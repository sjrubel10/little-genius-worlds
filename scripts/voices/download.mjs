/**
 * Downloads recordings of words made by native speakers for Lingua Libre (Wikimedia Commons, CC0 or CC BY-SA).
 * The list of files is in lingualibre-<lang>.json; the language is the first argument (default bn).
 *
 * Wikimedia asks automated downloads to say who is asking, so set a contact first:
 *   set VOICE_CONTACT=your-email@example.com      (PowerShell: $env:VOICE_CONTACT="...")
 *   node scripts/voices/download.mjs en
 *
 * It fetches one file every 5 seconds and can be stopped and started again at any time.
 * About 15 minutes for all files. Then run: node scripts/voices/build.mjs
 */
import fs from 'node:fs';

const contact = process.env.VOICE_CONTACT;
if (!contact) {
  console.error('Set VOICE_CONTACT to an e-mail address or web page first (see the top of this file).');
  process.exit(1);
}
if (/example\.(com|org)|apnar-email|your-email/i.test(contact)) {
  console.error('VOICE_CONTACT is still the sample address. Wikimedia refuses it (403): put your own e-mail or web page.');
  process.exit(1);
}
const LANG = process.argv[2] ?? 'bn';
const list = JSON.parse(fs.readFileSync(new URL(`./lingualibre-${LANG}.json`, import.meta.url), 'utf8'));
const dir = new URL(`../../voice-cache/human-${LANG}/`, import.meta.url);
fs.mkdirSync(dir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = { 'User-Agent': `LittleGeniusWorld-voice-build/1.0 (${contact})` };

const words = Object.entries(list);
let fetched = 0;
for (const [i, [word, { url }]] of words.entries()) {
  const file = new URL(`${Buffer.from(word).toString('hex')}.wav`, dir);
  if (fs.existsSync(file)) continue;
  for (let attempt = 1; attempt <= 6; attempt++) {
    await sleep(5000);
    const r = await fetch(url, { headers }).catch(() => null);
    if (r?.ok) {
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      fetched++;
      console.log(`${i + 1}/${words.length} ${word}`);
      break;
    }
    if (r?.status === 403) {
      console.error('Wikimedia refused the download (403): ' + (await r.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200));
      console.error('Check that VOICE_CONTACT is a real e-mail address or web page.');
      process.exit(1);
    }
    const wait = Number(r?.headers.get('retry-after') ?? 0) || 30 * attempt;
    console.log(`${word}: ${r?.status ?? 'no answer'}, waiting ${wait} s`);
    await sleep(wait * 1000);
  }
}
const have = fs.readdirSync(dir).length;
console.log(`Fetched ${fetched} now; ${have} of ${words.length} present.`);
