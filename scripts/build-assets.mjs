// Generates original, licence-free assets: sound effects (WAV) and the Lottie celebration.
// Usage: node scripts/build-assets.mjs
import fs from 'node:fs';
const out = new URL('../src/assets/', import.meta.url);
fs.mkdirSync(new URL('sounds/', out), { recursive: true });
fs.mkdirSync(new URL('lottie/', out), { recursive: true });

const RATE = 22050;
/** Toy instruments: xylophone bars, bubbles, springs and bells. `x` is seconds since the note began, `f` its pitch. */
const TAU = 2 * Math.PI;
const TOYS = {
  xylo: (x, f) => Math.exp(-7 * x) * Math.sin(TAU * f * x) + 0.45 * Math.exp(-18 * x) * Math.sin(TAU * f * 3.93 * x) + 0.15 * Math.exp(-40 * x) * Math.sin(TAU * f * 9.5 * x),
  bubble: (x, f) => Math.exp(-14 * x) * Math.sin(TAU * (f * x + f * 5 * x * x)),
  spring: (x, f) => Math.exp(-6 * x) * Math.sin(TAU * f * x + 5 * Math.exp(-3 * x) * Math.sin(TAU * 11 * x)),
  bell: (x, f) => 0.7 * Math.exp(-4 * x) * (Math.sin(TAU * f * x) + 0.4 * Math.sin(TAU * f * 2.76 * x) * Math.exp(-6 * x)),
};
/** notes: [toy, frequency, start, volume] */
function wav(name, seconds, notes) {
  const n = Math.floor(RATE * seconds);
  const v = new Float64Array(n);
  for (const [toy, f, at, vol] of notes)
    for (let i = Math.floor(at * RATE); i < n; i++) { const x = i / RATE - at; if (x >= 0) v[i] += vol * TOYS[toy](x, f) * Math.min(1, x / 0.004) * Math.min(1, (seconds - i / RATE) / 0.03); }
  // Never louder than about half of full scale: small ears, often close to the speaker.
  const peak = v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const gain = Math.min(1, 0.55 / peak);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  v.forEach((x, i) => b.writeInt16LE(Math.round(x * gain * 32000), 44 + i * 2));
  fs.writeFileSync(new URL(`sounds/${name}.wav`, out), b);
}
const [C5, D5, E5, G5, A5, C6, E6, G6, C7] = [523, 587, 659, 784, 880, 1047, 1319, 1568, 2093];
wav('tap', 0.16, [['bubble', 520, 0, 0.45]]);
wav('pop', 0.3, [['bubble', 340, 0, 0.6], ['bubble', 620, 0.09, 0.45]]);
// Three cheerful answers, so praise does not become monotonous.
wav('correct', 0.7, [['xylo', C5, 0, 0.5], ['xylo', E5, 0.09, 0.5], ['xylo', G5, 0.18, 0.5], ['xylo', C6, 0.27, 0.6]]);
wav('correct2', 0.7, [['xylo', G5, 0, 0.5], ['xylo', A5, 0.08, 0.5], ['xylo', C6, 0.16, 0.5], ['xylo', E6, 0.28, 0.55], ['bell', C7, 0.28, 0.2]]);
wav('correct3', 0.75, [['bubble', 420, 0, 0.45], ['xylo', E5, 0.1, 0.5], ['xylo', G5, 0.19, 0.5], ['xylo', E6, 0.32, 0.55]]);
wav('retry', 0.6, [['spring', 262, 0, 0.45]]); // a funny "boing", never a harsh buzzer
// "Ta-da!" with a bell for each of the three stars on the result screen.
wav('win', 2, [
  ['xylo', C5, 0, 0.5], ['xylo', E5, 0, 0.4], ['xylo', G5, 0.14, 0.5], ['xylo', C6, 0.14, 0.45],
  ['bell', E6, 0.3, 0.35], ['bell', G6, 0.65, 0.35], ['bell', C7, 1, 0.4], ['xylo', C5, 1, 0.45], ['xylo', G5, 1, 0.45], ['xylo', C6, 1, 0.45],
]);
wav('dance', 1.7, [C5, E5, G5, E5, A5, G5, E5, D5, C5, G5, C6].map((f, i) => ['xylo', f, i * 0.13, 0.5]));

// Confetti as a Lottie file: falling, spinning paper pieces.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const palette = ['#8065D9', '#FFC83D', '#FF8A65', '#4CC38A', '#42A5F5', '#F48FB1'];
let s = 7;
const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
const ease = { i: { x: [0.6], y: [1] }, o: { x: [0.3], y: [0] } };
const layers = Array.from({ length: 26 }, (_, i) => {
  const x = r(20, 380), start = Math.round(r(0, 25)), end = Math.round(r(80, 118));
  return {
    ddd: 0, ind: i + 1, ty: 4, nm: `p${i}`, sr: 1, ip: 0, op: 120, st: 0, bm: 0, ao: 0,
    ks: {
      o: { a: 1, k: [{ t: end - 15, s: [100], ...ease }, { t: end, s: [0] }] },
      r: { a: 1, k: [{ t: start, s: [0], ...ease }, { t: end, s: [r(-700, 700)] }] },
      p: { a: 1, k: [{ t: start, s: [x, -20, 0], i: { x: 0.7, y: 1 }, o: { x: 0.3, y: 0 } }, { t: end, s: [x + r(-60, 60), r(300, 430), 0] }] },
      a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] },
    },
    shapes: [{
      ty: 'gr', nm: 'g', it: [
        i % 3 ? { ty: 'rc', nm: 'r', d: 1, s: { a: 0, k: [14, 9] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 2 } }
          : { ty: 'el', nm: 'e', d: 1, s: { a: 0, k: [11, 11] }, p: { a: 0, k: [0, 0] } },
        { ty: 'fl', nm: 'f', c: { a: 0, k: [...hex(palette[i % 6]), 1] }, o: { a: 0, k: 100 }, r: 1 },
        { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
      ],
    }],
  };
});
fs.writeFileSync(new URL('lottie/confetti.json', out), JSON.stringify({ v: '5.7.0', fr: 60, ip: 0, op: 120, w: 400, h: 400, nm: 'confetti', ddd: 0, assets: [], layers }));
console.log('assets written');
