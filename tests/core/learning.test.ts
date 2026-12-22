import crypto from 'node:crypto';
import { lettersOf, MATH_TOPICS } from '../../src/content';
import { guideFor } from '../../src/content/guides';
import { catchRounds, choiceRounds, differenceRounds, GAMES, memoryDeck, orderRounds, scoreOf, spellRounds, starsFor } from '../../src/core/games';
import { createPin } from '../../src/core/pin';
import * as Q from '../../src/core/questions';
import { isTimeUp, levelFromStars } from '../../src/core/rules';
import { arabicForms, levelForAge, seeded, splitUnits, toDigits } from '../../src/core/text';
import { checkTrace, resample } from '../../src/core/tracing';
import { LANGS, type Level, type Point } from '../../src/types';

const LEVELS: Level[] = [1, 2, 3, 4, 5];
/** Reads a number written in any of the four digit styles. */
const digit = new Map(LANGS.flatMap((l) => Array.from({ length: 10 }, (_, i) => [toDigits(i, l), String(i)] as const)));
const value = (s: string) => Number([...s].map((c) => digit.get(c) ?? '').join(''));

describe('questions', () => {
  test('distinct options with one marked answer, for all ages and languages', () => {
    for (const lang of LANGS) for (const level of LEVELS) for (let seed = 1; seed <= 4; seed++) {
      const rng = seeded(seed);
      const all = [
        ...MATH_TOPICS.flatMap((m) => Q.mathQuestions(m.id, level, lang, rng)), ...Q.pictureQuiz(level, lang, rng, 5), ...Q.soundDetective(level, lang, rng, 5),
        ...Q.animalSoundQuiz(level, lang, rng, 5), ...Q.missingLetter(level, lang, rng, 5), ...Q.letterQuiz(level, lang, rng, 5),
        ...Q.grammarQuiz(10, lang, rng), ...Q.knowledgeQuiz(10, lang, rng),
      ];
      for (const q of all) {
        const o = q.options.map((x) => JSON.stringify(x));
        if (o.length < 2 || new Set(o).size !== o.length || !q.options[q.answer]) throw new Error(`${lang} ${level}: ${JSON.stringify(q)}`);
      }
    }
  });
  test('arithmetic answers are correct', () => {
    const f: Record<string, (a: number, b: number) => number> = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
    let checked = 0;
    for (const topic of ['addition', 'subtraction', 'multiplication', 'division'] as const) for (const lang of LANGS) for (const level of LEVELS)
      for (const q of Q.mathQuestions(topic, level, lang, seeded(level * 7), 8)) {
        const m = q.prompt.text!.match(/(\p{Nd}+) ([+−×÷]) (\p{Nd}+)/u)!;
        const r = f[m[2]!]!(value(m[1]!), value(m[3]!));
        expect(value(q.options[q.answer]!.text!)).toBe(r);
        expect(Number.isInteger(r) && r >= 0).toBe(true);
        checked++;
      }
    expect(checked).toBeGreaterThan(500);
  });
  test('counting shows as many fruits as the answer', () => {
    for (let s = 0; s < 50; s++) {
      const q = Q.countingQuestion(5, 'hi', seeded(s));
      expect(q.prompt.emoji!.split(' ')).toHaveLength(value(q.options[q.answer]!.text!));
    }
  });
});

describe('games', () => {
  test('there are 15 games and each can be played at every level in every language', () => {
    expect(GAMES).toHaveLength(15);
    for (const g of GAMES) for (const level of LEVELS) for (const lang of LANGS) {
      const rng = seeded(level + 3);
      switch (g.engine) {
        case 'choice': expect(choiceRounds(g.id, level, lang, rng).length).toBeGreaterThanOrEqual(4); break;
        case 'spell': {
          const rounds = spellRounds(g.id, level, lang, rng);
          expect(rounds.length).toBeGreaterThanOrEqual(3);
          for (const r of rounds) {
            expect(r.units.join('')).toBe(r.word);
            const left = [...r.tiles];
            for (const u of r.units) { expect(left).toContain(u); left.splice(left.indexOf(u), 1); }
            expect(left).toHaveLength(g.id === 'spelling-challenge' ? 2 : 0);
          }
          break;
        }
        case 'order':
          for (const r of orderRounds(g.id, level, lang, rng)) {
            expect([...r.shuffled].sort()).toEqual([...r.items].sort());
            expect(r.shuffled).not.toEqual(r.items);
            expect(new Set(r.items).size).toBe(level + 2);
          }
          break;
        case 'memory': {
          const n: Record<number, number> = {};
          for (const c of memoryDeck(level, lang, rng)) n[c.pair] = (n[c.pair] ?? 0) + 1;
          expect(Object.values(n).every((x) => x === 2)).toBe(true);
          break;
        }
        case 'difference':
          for (const r of differenceRounds(level, rng)) expect(r.top.flatMap((e, i) => (e === r.bottom[i] ? [] : [i]))).toEqual(r.changed);
          break;
        case 'catch':
          for (const r of catchRounds(level, lang, rng)) expect(r.balloons.filter((b) => b === r.target)).toHaveLength(1);
      }
    }
  });
  test('scoring', () => {
    expect([scoreOf(10, 0), scoreOf(10, 10), scoreOf(5, 500), scoreOf(0, 0)]).toEqual([100, 50, 20, 0]);
    expect([starsFor(100), starsFor(70), starsFor(20)]).toEqual([3, 2, 1]);
    expect([0, 9, 10, 25].map((s) => levelFromStars(s).level)).toEqual([1, 1, 2, 3]);
  });
});

describe('scripts', () => {
  test('Arabic forms', () => {
    expect(arabicForms('ب')).toEqual({ isolated: 'ب', initial: 'ب\u200d', medial: '\u200dب\u200d', final: '\u200dب', connects: true });
    expect(arabicForms('و')).toMatchObject({ initial: 'و', medial: '\u200dو', connects: false });
  });
  test('words split into the letters a child sees', () => {
    expect(splitUnits('বিড়াল').map((u) => u.normalize('NFC'))).toEqual(['বি', 'ড়া', 'ল'].map((u) => u.normalize('NFC')));
    expect(splitUnits('पेंसिल')).toEqual(['पें', 'सि', 'ल']);
    expect(splitUnits('চন্দ্র')).toEqual(['চ', 'ন্দ্র']);
    expect(splitUnits('बिल्ली')).toEqual(['बि', 'ल्ली']);
    expect(splitUnits('قطة')).toEqual(['ق', 'ط', 'ة']);
    expect(splitUnits('cat')).toEqual(['c', 'a', 't']);
  });
  test('digits and ages', () => {
    expect(LANGS.map((l) => toDigits(105, l))).toEqual(['১০৫', '105', '١٠٥', '१०५']);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(levelForAge)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });
});

describe('handwriting', () => {
  const shaky = (line: Point[]): Point[] => resample(line, 4).map(([x, y], i) => [x + Math.sin(i) * 3, y + Math.cos(i * 1.7) * 3]);
  test('careful tracing with a shaky hand passes for every letter', () => {
    const chars = LANGS.flatMap((l) => lettersOf(l).map((x) => x.char));
    expect(chars.filter((c) => !checkTrace(guideFor(c)!, guideFor(c)!.strokes.map(shaky)).passed)).toEqual([]);
  });
  test('a dot, half a letter, scribbling or another letter does not pass', () => {
    const o = guideFor('O')!;
    expect(checkTrace(o, [[[50, 12]]]).passed).toBe(false);
    expect(checkTrace(o, [o.strokes[0]!.slice(0, 12)]).hint).toBe('incomplete');
    const zigzag: Point[] = Array.from({ length: 40 }, (_, i) => [i % 2 ? 95 : 5, i * 2.5]);
    for (const c of ['O', 'ক', 'ب', 'अ']) expect([c, checkTrace(guideFor(c)!, [zigzag]).passed]).toEqual([c, false]);
    expect(checkTrace(guideFor('ব')!, o.strokes).passed).toBe(false);
    expect(checkTrace(guideFor('ب')!, guideFor('ا')!.strokes).passed).toBe(false);
    expect(checkTrace(o, []).passed).toBe(false);
  });
  test('writing backwards passes with a friendly hint', () => {
    const l = guideFor('L')!;
    expect(checkTrace(l, [[...l.strokes[0]!].reverse()])).toMatchObject({ passed: true, hint: 'direction' });
    expect(checkTrace(l, l.strokes)).toMatchObject({ passed: true, hint: 'ok' });
  });
});

describe('parent controls', () => {
  test('time limit', () => {
    expect([isTimeUp(1799, 30, 0), isTimeUp(1800, 30, 0), isTimeUp(1800, 30, 15), isTimeUp(99999, 0, 0)]).toEqual([false, true, false, false]);
  });
  test('PIN is hashed, locks after five wrong tries, and the lock survives a restart', async () => {
    const store = new Map<string, string>();
    let now = 0;
    const make = () => createPin({
      get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); }, remove: async (k) => { store.delete(k); },
      hash: async (s) => crypto.createHash('sha256').update(s).digest('hex'), salt: () => 'salt', now: () => now,
    });
    const p = make();
    expect((await p.check('0000')).ok).toBe(false); // no PIN yet must not open the gate
    await p.save('4826');
    expect([...store.values()].join()).not.toContain('4826');
    expect(await p.check('4826')).toEqual({ ok: true });
    for (let i = 0; i < 4; i++) expect(await p.check('1111')).toEqual({ ok: false, waitSeconds: 0 });
    expect(await p.check('1111')).toEqual({ ok: false, waitSeconds: 30 });
    expect(await make().check('4826')).toEqual({ ok: false, waitSeconds: 30 });
    now = 30_001;
    expect(await p.check('4826')).toEqual({ ok: true });
    await expect(p.save('12a4')).rejects.toThrow();
  });
});
