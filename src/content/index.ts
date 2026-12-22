/** Loads the bundled JSON content and exposes it as typed data. No lesson text lives in UI files. */
import type { Lang, Lesson, Localized } from '../types';
import { LANGS } from '../types';
import type { Pack, Poem, Story } from './schema';
import ar from './alphabet.ar.json';
import bn from './alphabet.bn.json';
import en from './alphabet.en.json';
import hi from './alphabet.hi.json';
import poemsJson from './poems.json';
import sentencesJson from './sentences.json';
import storiesJson from './stories.json';
import photoCredits from './photo-credits.json';
import vocabJson from './vocabulary.json';

export interface Letter { char: string; sound: string; word: string; emoji: string; meaning: string }
export interface LetterGroup { id: string; title: string; letters: Letter[] }
/** `photo` is set when a real photo is shipped for the word (scripts/build-photos.mjs); the emoji stands in elsewhere. */
export interface Word { id: string; emoji: string; category: string; text: Localized; photo?: string }
export interface Sentence { id: string; level: number; text: string; en: string }
export interface QuizItem { id: string; ageMin: number; q: string; o: string[]; a: number }

const localized = (cells: string[], from: number): Localized =>
  Object.fromEntries(LANGS.map((l, i) => [l, cells[from + i]!])) as Localized;

const groupsOf = (json: { groups: { id: string; title: string; letters: string[][] }[] }): LetterGroup[] =>
  json.groups.map((g) => ({
    id: g.id,
    title: g.title,
    letters: g.letters.map(([char, sound, word, emoji, meaning]) => ({
      char: char!, sound: sound!, word: word!, emoji: emoji!, meaning: meaning!,
    })),
  }));

export const alphabets: Record<Lang, LetterGroup[]> = {
  bn: groupsOf(bn), en: groupsOf(en), ar: groupsOf(ar), hi: groupsOf(hi),
};
/** Letters in teaching order (English uses capitals first, lowercase as a second group). */
export const lettersOf = (l: Lang) => alphabets[l].flatMap((g) => g.letters);

export const words: Word[] = vocabJson.words.map((c) => ({
  id: c[0]!, emoji: c[1]!, category: c[2]!, text: localized(c, 3), ...(c[0]! in photoCredits ? { photo: c[0]! } : {}),
}));
export const wordById = (id: string) => words.find((w) => w.id === id);
export const categories = [...new Set(words.map((w) => w.category))];

export const animalSounds = Object.entries(vocabJson.sounds as Record<string, string[]>).map(([id, s]) => ({
  word: wordById(id)!, sound: localized(s, 0),
}));
/** Every colour with real things of that colour, so the name is remembered with a picture (red: apple, tomato, strawberry). */
export const colors = vocabJson.colors.map((c) => ({
  id: c[0]!, hex: c[1]!, name: localized(c, 2),
  things: ((vocabJson.things as Record<string, string[][]>)[c[0]!] ?? []).map((x) => ({ emoji: x[0]!, name: localized(x, 1) })),
}));
export const shapes = vocabJson.shapes.map((c) => ({ id: c[0]!, name: localized(c, 1) }));

export const sentences = sentencesJson.sentences as Record<Lang, Sentence[]>;
export const grammar = sentencesJson.quiz as Record<Lang, QuizItem[]>;
export const knowledge = sentencesJson.knowledge as { id: string; ageMin: number; q: Localized; o: string[]; a: number }[];
export const compositions = sentencesJson.composition as {
  id: string; ageMin: number; title: Localized; hints: Record<Lang, string[]>;
}[];

export const builtInPoems = poemsJson.poems as Poem[];
export const builtInStories = storiesJson.stories as Story[];

const extra = new Map<string, Pack>();
/** Replaces the downloaded packs that are merged into the library. */
export function setDownloadedPacks(packs: Pack[]) {
  extra.clear();
  for (const p of packs) extra.set(p.packId, p);
}
function merge<T extends { id: string }>(base: T[], more: T[]): T[] {
  const byId = new Map(base.map((x) => [x.id, x]));
  for (const x of more) byId.set(x.id, x);
  return [...byId.values()];
}
export const allPoems = () => merge(builtInPoems, [...extra.values()].flatMap((p) => p.poems));
export const allStories = () => merge(builtInStories, [...extra.values()].flatMap((p) => p.stories));

export const suits = (item: { ageMin: number; ageMax?: number }, age: number) =>
  age >= item.ageMin && age <= (item.ageMax ?? 10);

export const MATH_TOPICS = [
  { id: 'counting', emoji: '🍎', ageMin: 1 },
  { id: 'shapes', emoji: '🔷', ageMin: 1 },
  { id: 'colors', emoji: '🎨', ageMin: 1 },
  { id: 'patterns', emoji: '🔁', ageMin: 3 },
  { id: 'addition', emoji: '➕', ageMin: 5 },
  { id: 'subtraction', emoji: '➖', ageMin: 5 },
  { id: 'problems', emoji: '🧩', ageMin: 6 },
  { id: 'multiplication', emoji: '✖️', ageMin: 7 },
  { id: 'tables', emoji: '📋', ageMin: 7 },
  { id: 'division', emoji: '➗', ageMin: 8 },
] as const;
export type MathTopic = (typeof MATH_TOPICS)[number]['id'];

/** The lesson catalogue seeded into SQLite. Ids are stable: progress and sync refer to them. */
export function buildLessons(): Lesson[] {
  const out: Lesson[] = [];
  const add = (l: Omit<Lesson, 'difficulty'>) => out.push({ ...l, difficulty: Math.ceil(l.ageMin / 2) });
  for (const lang of LANGS) {
    for (const g of alphabets[lang]) add({ id: `${lang}.alphabet.${g.id}`, lang, ageMin: 3, ageMax: 8, title: g.title, type: 'alphabet' });
    for (const c of categories) add({ id: `${lang}.vocabulary.${c}`, lang, ageMin: 1, ageMax: 10, title: c, type: 'vocabulary' });
    add({ id: `${lang}.colors`, lang, ageMin: 1, ageMax: 8, title: 'colors', type: 'vocabulary' });
    add({ id: `${lang}.numbers`, lang, ageMin: 1, ageMax: 8, title: '1–100', type: 'numbers' });
    add({ id: `${lang}.listening`, lang, ageMin: 3, ageMax: 10, title: 'listening', type: 'listening' });
    add({ id: `${lang}.quiz`, lang, ageMin: 3, ageMax: 10, title: 'quiz', type: 'quiz' });
    add({ id: `${lang}.sentences`, lang, ageMin: 5, ageMax: 10, title: 'sentences', type: 'sentence' });
    add({ id: `${lang}.grammar`, lang, ageMin: 7, ageMax: 10, title: 'grammar', type: 'quiz' });
    add({ id: `${lang}.knowledge`, lang, ageMin: 7, ageMax: 10, title: 'knowledge', type: 'quiz' });
    for (const c of compositions) add({ id: `${lang}.composition.${c.id}`, lang, ageMin: c.ageMin, ageMax: 10, title: c.title[lang], type: 'composition' });
    for (const m of ['letters', 'numbers', 'copy', 'words', 'sentences', 'free', 'dots'])
      add({ id: `${lang}.writing.${m}`, lang, ageMin: m === 'sentences' ? 6 : 3, ageMax: 10, title: m, type: 'writing' });
  }
  for (const m of MATH_TOPICS) add({ id: `math.${m.id}`, lang: null, ageMin: m.ageMin, ageMax: 10, title: m.id, type: 'math' });
  for (const p of builtInPoems) add({ id: `poem.${p.id}`, lang: p.language, ageMin: p.ageMin, ageMax: p.ageMax, title: p.title, type: 'poem' });
  for (const s of builtInStories) add({ id: `story.${s.id}`, lang: null, ageMin: s.ageMin, ageMax: s.ageMax, title: s.title.en, type: 'story' });
  add({ id: 'drawing', lang: null, ageMin: 1, ageMax: 10, title: 'drawing', type: 'drawing' });
  return out;
}
