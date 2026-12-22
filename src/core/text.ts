import type { Lang, Level } from '../types';

export const levelForAge = (age: number): Level =>
  Math.min(5, Math.max(1, Math.ceil(age / 2))) as Level;

export const isRtl = (l: Lang) => l === 'ar';

/** Tags understood by text-to-speech engines. */
export const speechLocale: Record<Lang, string> = { bn: 'bn-BD', en: 'en-US', ar: 'ar-SA', hi: 'hi-IN' };

const DIGITS: Record<Lang, string> = { bn: '০১২৩৪৫৬৭৮৯', en: '0123456789', ar: '٠١٢٣٤٥٦٧٨٩', hi: '०१२३४५६७८९' };

export const toDigits = (n: number | string, l: Lang) =>
  String(n).replace(/\d/g, (d) => DIGITS[l][Number(d)]!);

/** Which script a string is written in, so the matching font can be used. */
export function scriptOf(text: string): Lang {
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c >= 0x0980 && c <= 0x09ff) return 'bn';
    if (c >= 0x0900 && c <= 0x097f) return 'hi';
    if ((c >= 0x0600 && c <= 0x06ff) || (c >= 0xfb50 && c <= 0xfeff)) return 'ar';
  }
  return 'en';
}

const C_BN = '\\u0995-\\u09B9\\u09CE\\u09DC-\\u09DF';
const C_HI = '\\u0915-\\u0939\\u0958-\\u095F';
// consonant cluster (joined by virama) + vowel signs, or an independent vowel + marks
const AKSHARA = new RegExp(
  `[${C_BN}]\\u09BC?(?:\\u09CD[${C_BN}]\\u09BC?)*\\u09CD?[\\u09BE-\\u09CC\\u09D7]*[\\u0981-\\u0983]*` +
    `|[${C_HI}]\\u093C?(?:\\u094D[${C_HI}]\\u093C?)*\\u094D?[\\u093E-\\u094C]*[\\u0901-\\u0903]*` +
    `|\\P{M}\\p{M}*`,
  'gu',
);

/** Splits a word into the units a child sees as "one letter" (aksharas for Bengali and Hindi). */
export const splitUnits = (word: string): string[] => word.match(AKSHARA) ?? [];

const NON_CONNECTING = new Set(['ا', 'د', 'ذ', 'ر', 'ز', 'و']);
const ZWJ = '\u200D';

export interface ArabicForms { isolated: string; initial: string; medial: string; final: string; connects: boolean }

/** Joining forms, produced with zero-width joiners so the font's own shaping is used. */
export function arabicForms(letter: string): ArabicForms {
  const connects = !NON_CONNECTING.has(letter);
  return {
    isolated: letter,
    initial: connects ? letter + ZWJ : letter,
    medial: connects ? ZWJ + letter + ZWJ : ZWJ + letter,
    final: ZWJ + letter,
    connects,
  };
}

export type Rng = () => number;

/** Small seedable generator, so games are reproducible in tests. */
export function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const sample = <T>(items: readonly T[], n: number, rng: Rng) => shuffle(items, rng).slice(0, n);
