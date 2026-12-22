import type { Guide } from '../core/tracing';
import type { Lang, Point } from '../types';
import json from './guides.json';

const data = json as unknown as Record<string, [0 | 1, Point[][]]>;

/** Lines to trace for one letter or digit (built by scripts/build-guides.mjs). */
export function guideFor(char: string): Guide | null {
  const g = data[char];
  return g ? { ordered: g[0] === 1, strokes: g[1] } : null;
}
export const DIGIT_CHARS: Record<Lang, string[]> = {
  bn: [...'০১২৩৪৫৬৭৮৯'], en: [...'0123456789'], ar: [...'٠١٢٣٤٥٦٧٨٩'], hi: [...'०१२३४५६७८९'],
};
