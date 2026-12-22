/**
 * Looks on Wikimedia Commons for Lingua Libre recordings of the Bengali words that have none yet,
 * and adds the ones found to lingualibre-bn.json. Then run download.mjs and build.mjs.
 *
 *   PowerShell: $env:VOICE_CONTACT="..."; node scripts/voices/find.mjs
 *
 * One question every 2 seconds. Only freely licensed files (CC0, CC BY, CC BY-SA) are taken;
 * the speaker and licence are kept for the credits.
 */
import fs from 'node:fs';
import { voiceTexts } from '../voice-texts.mjs';

const contact = process.env.VOICE_CONTACT;
if (!contact || /example\.(com|org)|your-email/i.test(contact)) {
  console.error('Set VOICE_CONTACT to your own e-mail address or web page first.');
  process.exit(1);
}
const file = new URL('./lingualibre-bn.json', import.meta.url);
const list = JSON.parse(fs.readFileSync(file, 'utf8'));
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
  return null;
};
const PREFERRED = ['Titodutta', 'Symoum Syfullah Priyo', 'Tahmid'];

const wanted = [...new Set(voiceTexts('bn').map((x) => (Array.isArray(x) ? x[1] : x)))]
  .filter((t) => !t.includes(' ') && t.length > 1 && !list[t]);
let found = 0;
for (const word of wanted) {
  const res = await api({ action: 'query', list: 'search', srnamespace: 6, srlimit: 20, srsearch: `intitle:"LL-Q9610" intitle:"${word}"` });
  const titles = (res?.query?.search ?? []).map((s) => s.title).filter((t) => t.normalize('NFC').endsWith(`-${word.normalize('NFC')}.wav`));
  if (!titles.length) { console.log(`– ${word}`); continue; }
  const info = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiextmetadatafilter: 'LicenseShortName', titles: titles.join('|') });
  const pages = (info?.query?.pages ?? []).map((p) => {
    const speaker = p.title.replace(/^File:LL-Q9610 \(ben\)-/, '').replace(/-[^-]+\.wav$/, '');
    return { speaker, licence: p.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value ?? '', url: p.imageinfo?.[0]?.url };
  }).filter((p) => p.url && !/[\u0980-\u09ff]/.test(p.speaker) && /^(CC0|CC BY(-SA)? [\d.]+|Public domain)/i.test(p.licence));
  pages.sort((a, b) => (PREFERRED.indexOf(a.speaker) + 1 || 99) - (PREFERRED.indexOf(b.speaker) + 1 || 99));
  if (!pages.length) { console.log(`– ${word} (no free licence)`); continue; }
  list[word] = pages[0];
  found++;
  console.log(`+ ${word}  ${pages[0].speaker}, ${pages[0].licence}`);
  fs.writeFileSync(file, JSON.stringify(list, null, 1) + '\n');
}
console.log(`Found ${found} of ${wanted.length}.`);
