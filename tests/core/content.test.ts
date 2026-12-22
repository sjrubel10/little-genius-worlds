import {
  alphabets, animalSounds, buildLessons, builtInPoems, builtInStories, colors, grammar, knowledge, lettersOf, sentences, shapes, words,
} from '../../src/content';
import dots from '../../src/content/dots.json';
import { DIGIT_CHARS, guideFor } from '../../src/content/guides';
import { poemSchema, storySchema } from '../../src/content/schema';
import { GAMES } from '../../src/core/games';
import { BADGES } from '../../src/core/rules';
import { strokeStarts } from '../../src/core/tracing';
import { scriptOf } from '../../src/core/text';
import ar from '../../src/localization/ar.json';
import bn from '../../src/localization/bn.json';
import en from '../../src/localization/en.json';
import hi from '../../src/localization/hi.json';
import { LANGS } from '../../src/types';

test('alphabets are complete', () => {
  expect(LANGS.map((l) => alphabets[l].map((g) => g.letters.length))).toEqual([[11, 39], [26, 26], [28], [13, 36]]);
});
test('no letter appears twice in a language', () => {
  for (const l of LANGS) {
    const c = lettersOf(l).map((x) => x.char);
    expect(new Set(c).size).toBe(c.length);
  }
});
test('every example word contains its letter', () => {
  const bare = (s: string) => s.normalize('NFD').toLowerCase();
  const missing = LANGS.flatMap((l) => lettersOf(l).filter((x) => !bare(x.word).includes(bare(x.char))).map((x) => `${l}:${x.char}:${x.word}`));
  // अः is written as a sign inside words, so प्रातः shows only the ः part of it.
  expect(missing).toEqual(['hi:अः:प्रातः']);
});
test('every letter and digit has tracing lines inside the box', () => {
  for (const l of LANGS)
    for (const c of [...lettersOf(l).map((x) => x.char), ...DIGIT_CHARS[l]]) {
      const g = guideFor(c);
      expect([c, (g?.strokes.length ?? 0) > 0]).toEqual([c, true]);
      for (const [x, y] of g!.strokes.flat()) expect(x >= 0 && x <= 100 && y >= 0 && y <= 100).toBe(true);
    }
});
test('stories and poems match the schema the admin panel will use', () => {
  for (const p of builtInPoems) poemSchema.parse(p);
  for (const s of builtInStories) storySchema.parse(s);
  for (const l of LANGS) expect(builtInPoems.filter((p) => p.language === l)).toHaveLength(3);
});
test('texts are written in the right script', () => {
  for (const l of LANGS) {
    const texts = [
      ...words.map((w) => w.text[l]), ...animalSounds.map((a) => a.sound[l]), ...colors.map((c) => c.name[l]), ...shapes.map((s) => s.name[l]),
      ...sentences[l].map((s) => s.text), ...builtInStories.flatMap((s) => [s.title[l], s.moral[l], ...s.pages.map((p) => p.text[l])]),
    ];
    for (const text of texts) expect([text, scriptOf(text)]).toEqual([text, l]);
  }
});
test('quiz answers point at an option', () => {
  for (const q of [...LANGS.flatMap((l) => grammar[l]), ...knowledge]) expect(q.o[q.a]).toBeTruthy();
});
test('all four interface languages have the same keys and placeholders', () => {
  const holes = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort();
  const base = en as Record<string, string>;
  for (const other of [bn, ar, hi] as Record<string, string>[]) {
    expect(Object.keys(other)).toEqual(Object.keys(base));
    for (const k of Object.keys(base)) expect([k, holes(other[k]!)]).toEqual([k, holes(base[k]!)]);
  }
  for (const g of GAMES) expect(base[`g_${g.id}`] && base[`i_${g.id}`]).toBeTruthy();
  for (const b of BADGES) expect(base[`b_${b.id}`]).toBeTruthy();
});
test('lesson ids are unique', () => {
  const ids = buildLessons().map((l) => l.id);
  expect(new Set(ids).size).toBe(ids.length);
});
test('dots and stroke numbers never cover each other', () => {
  const apart = (points: number[][], min: number, name: string) => points.forEach((a, i) => points.slice(i + 1).forEach((b, j) => {
    if (Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < min) throw new Error(`${name}: ${i + 1} and ${i + j + 2} overlap`);
  }));
  for (const p of dots) apart(p.dots, 14, p.id);
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    const g = guideFor(c)!;
    if (g.ordered) apart(strokeStarts(g.strokes).map((m) => m.at), 9, c);
  }
});

test('a picture never stands for two words, so picture quizzes have one right answer', () => {
  // Words that share an emoji carry their own photo; at most one of them may show the bare emoji.
  const bare = new Map<string, string[]>();
  for (const w of words) if (!w.photo) bare.set(w.emoji, [...(bare.get(w.emoji) ?? []), w.id]);
  expect([...bare.values()].filter((ids) => ids.length > 1)).toEqual([]);
  expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
  for (const l of LANGS) {
    expect(words.filter((w) => !w.text[l]?.trim()).map((w) => w.id)).toEqual([]);
    expect(new Set(words.map((w) => w.text[l])).size).toBe(words.length);
  }
});
