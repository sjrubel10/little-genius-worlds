/**
 * Looks on Wikimedia Commons for Lingua Libre recordings of the app's words that have none yet,
 * and adds the ones found to lingualibre-<lang>.json. Then run download.mjs and build.mjs.
 *
 *   PowerShell: $env:VOICE_CONTACT="..."; node scripts/voices/find.mjs en     (bn, en, ar or hi)
 *
 * It lists every Lingua Libre file of the language once (500 names a question, kept in voice-cache),
 * then matches the words here. For one voice throughout, the speaker who recorded most of the words
 * is preferred. Only freely licensed files (CC0, CC BY, CC BY-SA) are taken; the speaker and licence
 * are kept for the credits.
 */
import fs from 'node:fs';
import { voiceTexts } from '../voice-texts.mjs';

const LANG = process.argv[2] ?? 'bn';
const CODE = { bn: 'Q9610 (ben)', en: 'Q1860 (eng)', ar: 'Q13955 (ara)', hi: 'Q1568 (hin)' }[LANG];
if (!CODE) { console.error('Language: bn, en, ar or hi'); process.exit(1); }
const contact = process.env.VOICE_CONTACT;
if (!contact || /example\.(com|org)|your-email/i.test(contact)) {
  console.error('Set VOICE_CONTACT to your own e-mail address or web page first.');
  process.exit(1);
}
const file = new URL(`./lingualibre-${LANG}.json`, import.meta.url);
const list = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const cache = new URL(`../../voice-cache/lingualibre-titles-${LANG}.json`, import.meta.url);
const headers = { 'User-Agent': `LittleGeniusWorld-voice-build/1.0 (${contact})` };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (params) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await sleep(2000);
    const r = await fetch(`https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&${new URLSearchParams(params)}`, { headers }).catch(() => null);
    if (r?.ok) return r.json();
    if (r?.status === 403) { console.error('Wikimedia refused (403). Check VOICE_CONTACT.'); process.exit(1); }
    await sleep(15000 * attempt);
  }
  throw new Error('Wikimedia does not answer; run again later.');
};

// 1. Every Lingua Libre file name of the language.
const prefix = `LL-${CODE}-`;
let titles;
if (fs.existsSync(cache)) titles = JSON.parse(fs.readFileSync(cache, 'utf8'));
else {
  titles = [];
  let from;
  do {
    const res = await api({ action: 'query', list: 'allpages', apnamespace: 6, aplimit: 500, apprefix: prefix, ...(from ? { apcontinue: from } : {}) });
    titles.push(...res.query.allpages.map((p) => p.title.slice(5)));
    from = res.continue?.apcontinue;
    process.stdout.write(`\r${titles.length} files listed`);
  } while (from);
  console.log();
  fs.mkdirSync(new URL('.', cache), { recursive: true });
  fs.writeFileSync(cache, JSON.stringify(titles));
}

// 2. Match the words. Arabic is compared without vowel signs, English without capitals.
const fold = (s) => {
  s = s.normalize('NFC').trim();
  if (LANG === 'en') s = s.toLowerCase().replace(/’/g, "'");
  if (LANG === 'ar') s = s.replace(/[\u064b-\u0652\u0670\u0640]/g, '');
  if (LANG === 'hi') s = s.replace(/\u093c/g, '');
  return s;
};
const SCRIPT = { bn: /[\u0980-\u09ff]/, ar: /[\u0600-\u06ff]/, hi: /[\u0900-\u097f]/, en: /^$/ }[LANG];
const byWord = new Map();
for (const t of titles) {
  if (!t.startsWith(prefix) || !/\.wav$/i.test(t)) continue;
  const rest = t.slice(prefix.length, -4);
  const cut = rest.indexOf('-');
  if (cut < 1) continue;
  const speaker = rest.slice(0, cut);
  const word = fold(rest.slice(cut + 1));
  // A speaker name in the language's own letters is usually part of a combined file name.
  if (SCRIPT.test(speaker)) continue;
  if (!byWord.has(word)) byWord.set(word, []);
  byWord.get(word).push({ title: `File:${t}`, speaker });
}
const wanted = [...new Set(voiceTexts(LANG).map((x) => x[0]))]
  .filter((t) => !t.includes(' ') && (LANG !== 'bn' || [...t].length > 1) && !/^\d+$/.test(t) && !list[t] && byWord.has(fold(t)));
const covers = new Map();
for (const w of wanted) for (const s of new Set(byWord.get(fold(w)).map((c) => c.speaker))) covers.set(s, (covers.get(s) ?? 0) + 1);
console.log(`${wanted.length} words have recordings. Speakers with most words:`, [...covers].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s, n]) => `${s} ${n}`).join(', '));

// 3. Licences, most prolific speaker first.
let found = 0;
for (const word of wanted) {
  const options = byWord.get(fold(word)).sort((a, b) => covers.get(b.speaker) - covers.get(a.speaker));
  const info = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiextmetadatafilter: 'LicenseShortName', titles: options.slice(0, 20).map((o) => o.title).join('|') });
  const pages = new Map((info.query.pages ?? []).map((p) => [p.title, p]));
  const pick = options.map((o) => {
    const p = pages.get(o.title);
    return { speaker: o.speaker, licence: p?.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value ?? '', url: p?.imageinfo?.[0]?.url };
  }).find((p) => p.url && /^(CC0|CC BY(-SA)? [\d.]+|Public domain)/i.test(p.licence));
  if (!pick) { console.log(`– ${word} (no free licence)`); continue; }
  list[word] = pick;
  found++;
  console.log(`+ ${word}  ${pick.speaker}, ${pick.licence}`);
  fs.writeFileSync(file, JSON.stringify(list, null, 1) + '\n');
}
console.log(`Found ${found} of ${wanted.length}.`);
