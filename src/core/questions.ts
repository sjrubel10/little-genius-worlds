/** Question generators shared by lessons and games. Pure functions: same seed, same questions. */
import {
  animalSounds, colors, grammar, knowledge, lettersOf, alphabets, shapes, words, type MathTopic,
} from '../content';
import type { Lang, Level } from '../types';
import { int, sample, shuffle, splitUnits, toDigits, type Rng } from './text';

/** `photo` is a word id: its real photo is shown instead of the emoji when the app ships one. */
export interface Visual { text?: string; emoji?: string; photo?: string; color?: string; shape?: string }
export interface Question {
  prompt: Visual & { i18n?: { key: string; params?: Record<string, string> } };
  /** Read aloud in the learning language when the question appears. */
  speech?: string;
  options: Visual[];
  answer: number;
}

const optionCount = (level: Level) => (level === 1 ? 2 : level === 2 ? 3 : 4);

function choose<T>(right: T, wrong: readonly T[], n: number, rng: Rng, show: (t: T) => Visual) {
  const all = shuffle([right, ...sample(wrong, n - 1, rng)], rng);
  return { options: all.map(show), answer: all.indexOf(right) };
}

function numberOptions(right: number, n: number, rng: Rng, lang: Lang) {
  const wrong = new Set<number>();
  for (let spread = 3; wrong.size < n - 1; spread++) {
    const c = right + int(rng, -spread, spread);
    if (c >= 0 && c !== right) wrong.add(c);
  }
  return choose(right, [...wrong], n, rng, (v) => ({ text: toDigits(v, lang) }));
}

/** Runs `make` until `n` questions with different answers/prompts exist (repeats only if it must). */
function many(n: number, make: (i: number) => Question): Question[] {
  const seen = new Set<string>();
  const out: Question[] = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const q = make(out.length);
    const key = JSON.stringify(q.prompt) + (q.speech ?? '') + q.options[q.answer]?.text;
    if (seen.has(key) && tries < n * 20) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

const COUNT_MAX: Record<Level, number> = { 1: 3, 2: 6, 3: 10, 4: 15, 5: 20 };
const ADD_MAX: Record<Level, number> = { 1: 3, 2: 5, 3: 10, 4: 50, 5: 100 };
const TIMES_MAX: Record<Level, number> = { 1: 2, 2: 3, 3: 5, 4: 10, 5: 12 };

export function countingQuestion(level: Level, lang: Lang, rng: Rng): Question {
  const n = int(rng, 1, COUNT_MAX[level]);
  const fruit = sample(words.filter((w) => w.category === 'fruits' && !w.photo), 1, rng)[0]!;
  return { prompt: { emoji: Array(n).fill(fruit.emoji).join(' '), i18n: { key: 'howMany' } }, ...numberOptions(n, optionCount(level), rng, lang) };
}

export function arithmetic(op: 'addition' | 'subtraction' | 'multiplication' | 'division', level: Level, rng: Rng) {
  if (op === 'addition' || op === 'subtraction') {
    const max = ADD_MAX[level];
    const x = int(rng, 1, max - 1);
    const y = int(rng, 1, max - x);
    return op === 'addition' ? { a: x, b: y, sign: '+', result: x + y } : { a: x + y, b: y, sign: '−', result: x };
  }
  const x = int(rng, 1, TIMES_MAX[level]);
  const y = int(rng, 1, 10);
  return op === 'multiplication' ? { a: x, b: y, sign: '×', result: x * y } : { a: x * y, b: x, sign: '÷', result: y };
}

function arithmeticQuestion(op: Parameters<typeof arithmetic>[0], level: Level, lang: Lang, rng: Rng): Question {
  const { a, b, sign, result } = arithmetic(op, level, rng);
  // Isolated left-to-right so Arabic interfaces do not flip the equation.
  return { prompt: { text: `\u2066${toDigits(a, lang)} ${sign} ${toDigits(b, lang)} = ?\u2069` }, ...numberOptions(result, optionCount(level), rng, lang) };
}

function patternQuestion(level: Level, rng: Rng): Question {
  const pool = sample(['🔴', '🔵', '🟢', '🟡', '🟣', '⭐', '🌸', '🍎'], 4, rng);
  const unit = level <= 2 ? [0, 1] : level === 3 ? sample([[0, 1, 2], [0, 0, 1], [0, 1, 1]], 1, rng)[0]! : sample([[0, 1, 2, 1], [0, 0, 1, 2], [0, 1, 1, 2]], 1, rng)[0]!;
  const length = unit.length * 2 + int(rng, 0, unit.length - 1);
  const at = (i: number) => pool[unit[i % unit.length]!]!;
  const right = at(length);
  return {
    prompt: { emoji: Array.from({ length }, (_, i) => at(i)).join(' ') + ' ❓', i18n: { key: 'patternQ' } },
    ...choose(right, pool.filter((p) => p !== right), Math.min(4, optionCount(level) + 1), rng, (e) => ({ emoji: e })),
  };
}

export function shapeQuestion(level: Level, lang: Lang, rng: Rng): Question {
  const s = sample(shapes, 1, rng)[0]!;
  return { prompt: { text: s.name[lang] }, speech: s.name[lang], ...choose(s, shapes.filter((x) => x !== s), optionCount(level), rng, (x) => ({ shape: x.id })) };
}

export function colorQuestion(level: Level, lang: Lang, rng: Rng): Question {
  const c = sample(colors, 1, rng)[0]!;
  return { prompt: { text: c.name[lang] }, speech: c.name[lang], ...choose(c, colors.filter((x) => x !== c), optionCount(level), rng, (x) => ({ color: x.hex })) };
}

export function mathQuestions(topic: MathTopic, level: Level, lang: Lang, rng: Rng, n = 8): Question[] {
  return many(n, () => {
    switch (topic) {
      case 'counting': return countingQuestion(level, lang, rng);
      case 'shapes': return shapeQuestion(level, lang, rng);
      case 'colors': return colorQuestion(level, lang, rng);
      case 'patterns': return patternQuestion(level, rng);
      case 'tables': return arithmeticQuestion('multiplication', level, lang, rng);
      case 'problems': {
        const add = rng() < 0.5;
        const { a, b, result } = arithmetic(add ? 'addition' : 'subtraction', Math.min(level, 4) as Level, rng);
        const e = sample(['🍎', '🎈', '🖍️', '🌸'], 1, rng)[0]!;
        return {
          prompt: { i18n: { key: add ? 'wordProblemAdd' : 'wordProblemSub', params: { a: toDigits(a, lang), b: toDigits(b, lang), e } } },
          ...numberOptions(result, optionCount(level), rng, lang),
        };
      }
      default: return arithmeticQuestion(topic, level, lang, rng);
    }
  });
}

export const pictureQuiz = (level: Level, lang: Lang, rng: Rng, n: number) =>
  many(n, () => {
    const w = sample(words, 1, rng)[0]!;
    return { prompt: { emoji: w.emoji, photo: w.photo }, ...choose(w, words.filter((x) => x !== w), optionCount(level), rng, (x) => ({ text: x.text[lang] })) };
  });

export const soundDetective = (level: Level, lang: Lang, rng: Rng, n: number) =>
  many(n, () => {
    const w = sample(words, 1, rng)[0]!;
    return { prompt: { text: w.text[lang] }, speech: w.text[lang], ...choose(w, words.filter((x) => x !== w), optionCount(level), rng, (x) => ({ emoji: x.emoji, photo: x.photo })) };
  });

export const animalSoundQuiz = (level: Level, lang: Lang, rng: Rng, n: number) =>
  many(n, () => {
    const a = sample(animalSounds, 1, rng)[0]!;
    return { prompt: { text: a.sound[lang] }, speech: a.sound[lang], ...choose(a, animalSounds.filter((x) => x !== a), optionCount(level), rng, (x) => ({ emoji: x.word.emoji })) };
  });

/** Words short enough to spell at this level. */
export function spellable(level: Level, lang: Lang) {
  const max = level <= 2 ? 3 : level === 3 ? 4 : level === 4 ? 5 : 8;
  return words.filter((w) => {
    const u = splitUnits(w.text[lang]);
    return !/\s/.test(w.text[lang]) && u.length >= 2 && u.length <= max;
  });
}

export const missingLetter = (level: Level, lang: Lang, rng: Rng, n: number) => {
  const pool = spellable(level, lang);
  const units = [...new Set(pool.flatMap((w) => splitUnits(w.text[lang])))];
  return many(n, () => {
    const w = sample(pool, 1, rng)[0]!;
    const parts = splitUnits(w.text[lang]);
    const at = int(rng, 0, parts.length - 1);
    const right = parts[at]!;
    return {
      prompt: { emoji: w.emoji, photo: w.photo, text: parts.map((p, i) => (i === at ? '▢' : p)).join(lang === 'ar' ? ' ' : '') },
      speech: w.text[lang],
      ...choose(right, units.filter((u) => u !== right), optionCount(level), rng, (u) => ({ text: u })),
    };
  });
};

export const letterQuiz = (level: Level, lang: Lang, rng: Rng, n: number) => {
  // English shows capitals only, so "Aa" pairs never appear as two different answers.
  const pool = lang === 'en' ? alphabets.en[0]!.letters : lettersOf(lang);
  return many(n, () => {
    const l = sample(pool, 1, rng)[0]!;
    return { prompt: { emoji: l.emoji, text: l.word }, speech: l.word, ...choose(l, pool.filter((x) => !l.word.toLowerCase().includes(x.char.toLowerCase())), optionCount(level), rng, (x) => ({ text: x.char })) };
  });
};

function fixed(items: { q: string; o: string[]; a: number }[], rng: Rng): Question[] {
  return shuffle(items, rng).map((it) => {
    const right = it.o[it.a]!;
    const o = shuffle(it.o, rng);
    return { prompt: { text: it.q }, options: o.map((text) => ({ text })), answer: o.indexOf(right) };
  });
}
export const grammarQuiz = (age: number, lang: Lang, rng: Rng) => fixed(grammar[lang].filter((q) => age >= q.ageMin), rng);
export const knowledgeQuiz = (age: number, lang: Lang, rng: Rng) =>
  fixed(knowledge.filter((k) => age >= k.ageMin).map((k) => ({ q: k.q[lang], o: k.o, a: k.a })), rng);
