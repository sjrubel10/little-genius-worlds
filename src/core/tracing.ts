/** Handwriting check. All coordinates are in a 0–100 box, independent of screen size. */
import type { Point } from '../types';

/** `ordered` means stroke order and direction were written by hand and may be taught with arrows. */
export interface Guide { strokes: Point[][]; ordered: boolean }

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Evenly spaced points along a line; also used to draw the dotted letter. */
export function resample(line: Point[], step: number): Point[] {
  if (line.length === 0) return [];
  const out: Point[] = [line[0]!];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const d = dist(a, b);
    let t = step - carry;
    while (t <= d) {
      out.push([a[0] + ((b[0] - a[0]) * t) / d, a[1] + ((b[1] - a[1]) * t) / d]);
      t += step;
    }
    carry = d - (t - step);
  }
  const last = line.at(-1)!;
  if (dist(out.at(-1)!, last) > step / 3) out.push(last);
  return out;
}

export type TraceHint = 'ok' | 'incomplete' | 'offLine' | 'direction';
export interface TraceResult { passed: boolean; coverage: number; accuracy: number; score: number; hint: TraceHint }

/**
 * coverage: how much of the letter was traced; accuracy: how much ink is near the letter.
 * Both must be good, so scribbling over the whole box or drawing one dot does not pass.
 */
export function checkTrace(guide: Guide, ink: Point[][], tolerance = 9): TraceResult {
  const target = guide.strokes.flatMap((s) => resample(s, 3));
  const drawn = ink.flatMap((s) => resample(s, 3));
  if (!target.length || !drawn.length) return { passed: false, coverage: 0, accuracy: 0, score: 0, hint: 'incomplete' };
  const near = (p: Point, set: Point[]) => set.some((q) => dist(p, q) <= tolerance);
  const coverage = target.filter((p) => near(p, drawn)).length / target.length;
  // Ink far longer than the letter is scribbling even when it stays close to the lines.
  const excess = Math.min(1, (target.length * 2.5) / drawn.length);
  const accuracy = (drawn.filter((p) => near(p, target)).length / drawn.length) * excess;
  const score = Math.round(100 * Math.min(1, coverage * 0.5 + accuracy * 0.5));
  const passed = coverage >= 0.8 && accuracy >= 0.7;
  let hint: TraceHint = passed ? 'ok' : coverage < 0.8 ? 'incomplete' : 'offLine';
  if (passed && guide.ordered && ink[0] && ink[0].length > 1 && !startsRight(guide.strokes[0]!, ink[0])) hint = 'direction';
  return { passed, coverage, accuracy, score, hint };
}

const startsRight = (stroke: Point[], ink: Point[]) =>
  dist(stroke[0]!, ink[0]!) <= dist(stroke.at(-1)!, ink[0]!) + 4;

export const toSvgPath = (line: Point[], scale = 1) => {
  if (!line.length) return '';
  const f = (p: Point) => `${(p[0] * scale).toFixed(1)} ${(p[1] * scale).toFixed(1)}`;
  // A single tap still leaves a dot (needed for i, j and Arabic letters).
  if (line.length === 1) return `M${f(line[0]!)} l0.1 0.1`;
  return `M${f(line[0]!)} ` + line.slice(1).map((p) => `L${f(p)}`).join(' ');
};

export const lineLength = (line: Point[]) => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]) : 0), 0);

/** The point at this distance from the start, measured along the line. */
export function pointAlong(line: Point[], distance: number): Point {
  let left = distance;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const part = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (part >= left && part > 0) return [a[0] + ((b[0] - a[0]) * left) / part, a[1] + ((b[1] - a[1]) * left) / part];
    left -= part;
  }
  return line[line.length - 1]!;
}

/**
 * Where to draw the stroke numbers. A number that would cover an earlier one moves along its own
 * stroke until there is room; `skip` is how far it moved.
 */
export function strokeStarts(strokes: Point[][]): { at: Point; skip: number }[] {
  const marks: { at: Point; skip: number }[] = [];
  for (const s of strokes) {
    const length = lineLength(s);
    let skip = 0;
    const covered = () => marks.some((m) => dist(m.at, pointAlong(s, skip)) < 9.5);
    while (covered() && skip < length) skip += 1;
    marks.push({ at: pointAlong(s, skip), skip });
  }
  return marks;
}
