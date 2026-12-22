/**
 * Real photos for words that have no fitting 3D picture (ইলিশ, কদম, কামরাঙা …), from Wikimedia Commons.
 * scripts/photos.json maps a word id to the English Wikipedia article whose main photo is used, or to a
 * Commons file ("File:…") when that photo does not suit. Only freely licensed files are taken (CC0, public
 * domain, CC BY, CC BY-SA); author and licence go to src/content/photo-credits.json, shown on the About page.
 * Each photo is cut to a centred square and saved as a 256 px WebP (about 15–25 KB).
 *
 *   PowerShell: $env:VOICE_CONTACT="your e-mail"; node scripts/build-photos.mjs
 *   Optional: $env:SHEET="C:/path/sheet.png" also saves one picture with every photo, to check them by eye.
 */
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const SIZE = 256;
const OUT = 'src/assets/photos';
const CACHE = 'node_modules/.cache/photos';
const contact = process.env.VOICE_CONTACT;
if (!contact || /example\.(com|org)|your-email/i.test(contact)) {
  console.error('Set VOICE_CONTACT to your own e-mail address or web page first (Wikimedia asks for it).');
  process.exit(1);
}
const headers = { 'User-Agent': `LittleGeniusWorld-photo-build/1.0 (${contact})` };
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, as = 'json') {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await sleep(1500);
    const r = await fetch(url, { headers }).catch(() => null);
    if (r?.ok) return as === 'json' ? r.json() : Buffer.from(await r.arrayBuffer());
    if (r?.status === 403) throw new Error('Wikimedia refused (403). Check VOICE_CONTACT.');
    await sleep(10000 * attempt);
  }
  throw new Error(`No answer: ${url}`);
}
const api = (host, params) => get(`https://${host}/w/api.php?format=json&formatversion=2&${new URLSearchParams(params)}`);
const plain = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim();
const FREE = /^(CC0|Public domain|PD|CC BY(-SA)? [\d.]+( [a-z]+)?)$/i;

const wanted = JSON.parse(fs.readFileSync('scripts/photos.json', 'utf8'));
const creditsFile = 'src/content/photo-credits.json';
const old = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : {};
const credits = {};
const problems = [];

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, pipe: true });
const page = await browser.newPage();
for (const [id, source] of Object.entries(wanted)) {
  const out = `${OUT}/${id}.webp`;
  // Already made from the same source: keep it.
  if (fs.existsSync(out) && old[id]?.source === source) { credits[id] = old[id]; continue; }
  try {
    let file = source.startsWith('File:') ? source.slice(5) : null;
    if (!file) {
      const r = await api('en.wikipedia.org', { action: 'query', prop: 'pageimages', piprop: 'name', redirects: 1, titles: source });
      file = r.query?.pages?.[0]?.pageimage;
      if (!file) throw new Error('article has no main photo');
    }
    const r = await api('commons.wikimedia.org', { action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata|user', iiurlwidth: 640, titles: `File:${file}` });
    const info = r.query?.pages?.[0]?.imageinfo?.[0];
    if (!info) throw new Error(`not on Commons: ${file}`);
    const m = info.extmetadata ?? {};
    const licence = plain(m.LicenseShortName?.value);
    if (!FREE.test(licence) || m.NonFree?.value === 'true') throw new Error(`licence "${licence}" is not free: ${file}`);
    const img = await get(info.thumburl ?? info.url, 'buffer');
    const type = /\.png$/i.test(file) ? 'png' : 'jpeg';
    const webp = await page.evaluate(async (data, size) => {
      const im = new Image(); im.src = data; await im.decode();
      const side = Math.min(im.naturalWidth, im.naturalHeight);
      const c = document.createElement('canvas'); c.width = size; c.height = size;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
      g.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      return c.toDataURL('image/webp', 0.75);
    }, `data:image/${type};base64,${img.toString('base64')}`, SIZE);
    fs.writeFileSync(out, Buffer.from(webp.split(',')[1], 'base64'));
    credits[id] = { source, file, author: plain(m.Artist?.value).slice(0, 80) || info.user || 'unknown', licence };
    console.log(`+ ${id}  ${file}  ${credits[id].author}, ${licence}`);
  } catch (e) {
    problems.push(`${id}: ${e.message}`);
  }
}

// Photos no longer wanted are removed; the app's map and the credits are written again.
for (const f of fs.readdirSync(OUT)) if (!credits[f.replace(/\.webp$/, '')]) fs.rmSync(`${OUT}/${f}`);
const ids = Object.keys(credits).sort();
fs.writeFileSync('src/components/photos.ts', `// Generated by scripts/build-photos.mjs — do not edit.
// Photos from Wikimedia Commons; authors and licences are in src/content/photo-credits.json.
export const PHOTOS: Record<string, number> = {
${ids.map((id) => `  ${JSON.stringify(id)}: require('../assets/photos/${id}.webp'),`).join('\n')}
};
`);
fs.writeFileSync(creditsFile, JSON.stringify(Object.fromEntries(ids.map((id) => [id, credits[id]])), null, 1) + '\n');

if (process.env.SHEET) {
  const cells = ids.map((id) => `<figure><img src="data:image/webp;base64,${fs.readFileSync(`${OUT}/${id}.webp`).toString('base64')}"><figcaption>${id}</figcaption></figure>`).join('');
  await page.setViewport({ width: 1200, height: 800 });
  await page.setContent(`<style>body{margin:8px;display:flex;flex-wrap:wrap;gap:6px;font:14px sans-serif}figure{margin:0;width:140px;text-align:center}img{width:140px;height:140px;border-radius:70px;object-fit:cover}</style>${cells}`);
  await page.screenshot({ path: process.env.SHEET, fullPage: true });
}
await browser.close();
const bytes = ids.reduce((s, id) => s + fs.statSync(`${OUT}/${id}.webp`).size, 0);
console.log(`${ids.length} photos, ${Math.round(bytes / 1024)} KB.${problems.length ? `\nNot made:\n${problems.join('\n')}` : ''}`);
