/** Game catalogue and round generators. The UI only draws what these return. */
import { alphabets } from '../content';
import type { Lang, Level } from '../types';
import * as Q from './questions';
import { int, sample, shuffle, splitUnits, toDigits, type Rng } from './text';

export const GAMES = [
  { id: 'letter-catcher', emoji: '🎈', engine: 'catch', ageMin: 3, color: '#FFE5A8' },
  { id: 'fruit-counting', emoji: '🍎', engine: 'choice', ageMin: 1, color: '#FFE8D9' },
  { id: 'word-builder', emoji: '🧱', engine: 'spell', ageMin: 4, color: '#DDF7EA' },
  { id: 'memory-match', emoji: '🃏', engine: 'memory', ageMin: 2, color: '#E1F1FF' },
  { id: 'color-puzzle', emoji: '🎨', engine: 'choice', ageMin: 1, color: '#FBE1EE' },
  { id: 'shape-matching', emoji: '🔷', engine: 'choice', ageMin: 1, color: '#E8E2FA' },
  { id: 'sound-detective', emoji: '🕵️', engine: 'choice', ageMin: 2, color: '#FFE5A8' },
  { id: 'math-adventure', emoji: '🗺️', engine: 'choice', ageMin: 4, color: '#DDF7EA' },
  { id: 'missing-letter', emoji: '❓', engine: 'choice', ageMin: 5, color: '#FFE8D9' },
  { id: 'picture-quiz', emoji: '🖼️', engine: 'choice', ageMin: 3, color: '#E1F1FF' },
  { id: 'animal-sound', emoji: '🐮', engine: 'choice', ageMin: 1, color: '#DDF7EA' },
  { id: 'number-puzzle', emoji: '🔢', engine: 'order', ageMin: 3, color: '#E8E2FA' },
  { id: 'spelling-challenge', emoji: '✏️', engine: 'spell', ageMin: 6, color: '#FBE1EE' },
  { id: 'find-difference', emoji: '🔍', engine: 'difference', ageMin: 3, color: '#FFE5A8' },
  { id: 'alphabet-puzzle', emoji: '🧩', engine: 'order', ageMin: 3, color: '#E1F1FF' },
] as const;
export type GameId = (typeof GAMES)[number]['id'];
export const gameById = (id: string) => GAMES.find((g) => g.id === id);

const ROUNDS: Record<Level, number> = { 1: 4, 2: 5, 3: 6, 4: 8, 5: 10 };

export function choiceRounds(id: GameId, level: Level, lang: Lang, rng: Rng): Q.Question[] {
  const n = ROUNDS[level];
  const repeat = (make: () => Q.Question) => {
    const out: Q.Question[] = [];
    while (out.length < n) {
      const q = make();
      // Avoid asking the same thing twice in a row.
      if (JSON.stringify(q.prompt) !== JSON.stringify(out.at(-1)?.prompt)) out.push(q);
    }
    return out;
  };
  switch (id) {
    case 'fruit-counting': return repeat(() => Q.countingQuestion(level, lang, rng));
    case 'color-puzzle': return repeat(() => Q.colorQuestion(level, lang, rng));
    case 'shape-matching': return repeat(() => Q.shapeQuestion(level, lang, rng));
    case 'sound-detective': return Q.soundDetective(level, lang, rng, n);
    case 'missing-letter': return Q.missingLetter(level, lang, rng, n);
    case 'picture-quiz': return Q.pictureQuiz(level, lang, rng, n);
    case 'animal-sound': return Q.animalSoundQuiz(level, lang, rng, n);
    case 'math-adventure': {
      const ops = level <= 2 ? ['addition'] as const : level === 3 ? ['addition', 'subtraction'] as const
        : ['addition', 'subtraction', 'multiplication', 'division'] as const;
      return Array.from({ length: n }, (_, i) => Q.mathQuestions(ops[i % ops.length]!, level, lang, rng, 1)[0]!);
    }
    default: throw new Error(`${id} is not a multiple-choice game`);
  }
}

export interface SpellRound { emoji: string; word: string; units: string[]; tiles: string[]; showWord: boolean }
export function spellRounds(id: GameId, level: Level, lang: Lang, rng: Rng): SpellRound[] {
  const pool = Q.spellable(level, lang);
  const hard = id === 'spelling-challenge';
  const spare = [...new Set(pool.flatMap((w) => splitUnits(w.text[lang])))];
  return sample(pool, Math.min(5, pool.length), rng).map((w) => {
    const word = w.text[lang];
    const units = splitUnits(word);
    const extra = hard ? sample(spare.filter((u) => !units.includes(u)), 2, rng) : [];
    let tiles = shuffle([...units, ...extra], rng);
    // Never hand over the word already in order.
    for (let i = 0; i < 5 && tiles.join() === units.join(); i++) tiles = shuffle(tiles, rng);
    return { emoji: w.emoji, word, units, tiles, showWord: !hard };
  });
}

export interface MemoryCard { key: string; pair: number; emoji?: string; text?: string }
export function memoryDeck(level: Level, lang: Lang, rng: Rng): MemoryCard[] {
  const pairs = { 1: 2, 2: 3, 3: 4, 4: 6, 5: 8 }[level];
  // Same-picture pairs would be ambiguous, so take letters with distinct pictures.
  const unique = [...new Map(alphabets[lang].flatMap((g) => g.letters).map((l) => [l.emoji, l])).values()];
  return shuffle(sample(unique, pairs, rng).flatMap((l, i): MemoryCard[] => [
    { key: `${i}a`, pair: i, emoji: l.emoji },
    level <= 2 ? { key: `${i}b`, pair: i, emoji: l.emoji } : { key: `${i}b`, pair: i, text: l.word },
  ]), rng);
}

export interface OrderRound { items: string[]; shuffled: string[] }
export function orderRounds(id: GameId, level: Level, lang: Lang, rng: Rng): OrderRound[] {
  const size = level + 2;
  return Array.from({ length: 4 }, () => {
    let items: string[];
    if (id === 'number-puzzle') {
      const max = { 1: 5, 2: 10, 3: 20, 4: 50, 5: 100 }[level];
      items = sample(Array.from({ length: max }, (_, i) => i + 1), size, rng).sort((a, b) => a - b).map((n) => toDigits(n, lang));
    } else {
      const groups = alphabets[lang];
      const letters = groups[int(rng, 0, groups.length - 1)]!.letters;
      const from = int(rng, 0, letters.length - size);
      items = letters.slice(from, from + size).map((l) => l.char);
    }
    let shuffled = shuffle(items, rng);
    while (shuffled.join() === items.join()) shuffled = shuffle(items, rng);
    return { items, shuffled };
  });
}

export interface DifferenceRound { columns: number; top: string[]; bottom: string[]; changed: number[] }
export function differenceRounds(level: Level, rng: Rng): DifferenceRound[] {
  const pool = ['🌳', '🌸', '🍎', '🐦', '🦋', '🏠', '☁️', '🌻', '🐟', '🍄', '🐞', '⭐', '🎈', '🐌'];
  const columns = level <= 2 ? 3 : 4;
  const cells = columns * (level <= 2 ? 2 : 3);
  return Array.from({ length: 3 }, () => {
    const top = Array.from({ length: cells }, () => pool[int(rng, 0, pool.length - 1)]!);
    const changed = sample(top.map((_, i) => i), Math.min(level + 1, 5), rng).sort((a, b) => a - b);
    const bottom = top.map((e, i) => (changed.includes(i) ? sample(pool.filter((p) => p !== e), 1, rng)[0]! : e));
    return { columns, top, bottom, changed };
  });
}

export interface CatchRound { target: string; balloons: string[] }
export function catchRounds(level: Level, lang: Lang, rng: Rng): CatchRound[] {
  const letters = alphabets[lang][0]!.letters.map((l) => l.char);
  const count = { 1: 3, 2: 4, 3: 5, 4: 6, 5: 8 }[level];
  return sample(letters, ROUNDS[level], rng).map((target) => ({
    target, balloons: shuffle([target, ...sample(letters.filter((l) => l !== target), count - 1, rng)], rng),
  }));
}

/** 0–100. Mistakes lower the score gently and never below 20 for a finished game. */
export const scoreOf = (total: number, mistakes: number) =>
  total <= 0 ? 0 : Math.max(20, Math.round((100 * total) / (total + mistakes)));

export const starsFor = (score: number): 1 | 2 | 3 => (score >= 85 ? 3 : score >= 60 ? 2 : 1);
