/** Everything the app says aloud, per language: [text as the app asks for it, text as it must be read]. */
import fs from 'node:fs';
const json = (f) => JSON.parse(fs.readFileSync(new URL(`../src/content/${f}.json`, import.meta.url), 'utf8'));
const LANGS = ['bn', 'en', 'ar', 'hi'];

const NUMBERS = {
  bn: 'এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই একশ',
  hi: 'एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ',
};
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const english = (n) => (n === 100 ? 'one hundred' : n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ''));
const DIGITS = { bn: '০১২৩৪৫৬৭৮৯', en: '0123456789', hi: '०१२३४५६७८९' };

/** Letters that sound alike have a full name in Bengali schools; the bare sign would be ambiguous. */
const BN_NAMES = {
  অ: 'স্বরে অ', আ: 'স্বরে আ', ই: 'হ্রস্ব ই', ঈ: 'দীর্ঘ ঈ', উ: 'হ্রস্ব উ', ঊ: 'দীর্ঘ ঊ', ঋ: 'রি', ঙ: 'উঁয়ো', জ: 'বর্গীয় জ', ঞ: 'ইঁয়ো', ণ: 'মূর্ধন্য ণ', ন: 'দন্ত্য ন',
  য: 'অন্তঃস্থ য', শ: 'তালব্য শ', ষ: 'মূর্ধন্য ষ', স: 'দন্ত্য স', ড়: 'ডয়ে শূন্য ড়', ঢ়: 'ঢয়ে শূন্য ঢ়', য়: 'অন্তঃস্থ অ', র: 'বয়ে শূন্য র', ৎ: 'খণ্ড ত', 'ং': 'অনুস্বার', 'ঃ': 'বিসর্গ', 'ঁ': 'চন্দ্রবিন্দু',
};
const names = new Map(Object.entries(BN_NAMES).map(([k, v]) => [k.normalize('NFC'), v]));

export function voiceTexts(lang) {
  const out = new Map();
  const add = (text, read = text) => { if (!out.has(text)) out.set(text, read); };
  for (const g of json(`alphabet.${lang}`).groups) for (const [char, , word] of g.letters) {
    add(char, lang === 'bn' ? names.get(char.normalize('NFC')) ?? char : lang === 'en' ? (char.toUpperCase() === 'A' ? 'Ay' : char.toUpperCase()) : char);
    add(word);
  }
  const at = LANGS.indexOf(lang);
  const v = json('vocabulary');
  for (const w of v.words) add(w[3 + at]);
  for (const s of Object.values(v.sounds)) add(s[at]);
  for (const c of v.colors) add(c[2 + at]);
  for (const list of Object.values(v.things ?? {})) for (const x of list) add(x[1 + at]);
  for (const s of v.shapes) add(s[1 + at]);
  for (const s of json('sentences').sentences[lang]) add(s.text);
  for (const p of json('poems').poems) if (p.language === lang) p.lines.forEach((l) => add(l));
  for (const s of json('stories').stories) { s.pages.forEach((p) => add(p.text[lang])); add(s.moral[lang]); }
  add(JSON.parse(fs.readFileSync(new URL(`../src/localization/${lang}.json`, import.meta.url), 'utf8')).readyToLearn);
  const words = NUMBERS[lang]?.split(' ');
  if (words && words.length !== 100) throw new Error(`${lang}: ${words.length} numbers`);
  const zero = { bn: 'শূন্য', hi: 'शून्य' }[lang];
  for (let n = 0; n <= 100; n++) {
    const read = lang === 'en' ? english(n) : n ? words?.[n - 1] : zero;
    if (!read) continue;
    add(String(n), read);
    if (n < 10) add(DIGITS[lang][n], read);
  }
  return [...out];
}
