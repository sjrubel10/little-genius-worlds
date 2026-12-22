// Builds src/content/guides.json: the lines a child traces for every letter and digit.
//  - Latin letters and 0-9: hand-written order and direction (ordered = 1)
//  - Bengali, Hindi, Arabic: centre line taken from the Noto fonts (ordered = 0, no arrows shown)
// Usage: node scripts/build-guides.mjs   (needs a current Edge or Chrome; set CHROME to its path if needed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import svgpath from 'svgpath';
import { LATIN } from './latin-strokes.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const font = (f) => fs.readFileSync(path.join(root, 'node_modules/@expo-google-fonts', f)).toString('base64');

function flatten(d) {
  const pts = [];
  svgpath(d).abs().iterate((s, _i, x, y) => {
    const [c, ...a] = s;
    if (c === 'M' || c === 'L') pts.push([a[0], a[1]]);
    else if (c === 'C')
      for (let k = 1; k <= 14; k++) {
        const t = k / 14, u = 1 - t;
        pts.push([0, 1].map((i) => u ** 3 * [x, y][i] + 3 * u * u * t * a[i] + 3 * u * t * t * a[i + 2] + t ** 3 * a[i + 4]));
      }
    else throw new Error('Unsupported command ' + c);
  });
  return pts;
}

const jobs = [
  ['bn', 'noto-sans-bengali/400Regular/NotoSansBengali_400Regular.ttf', '০১২৩৪৫৬৭৮৯'],
  ['hi', 'noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf', '०१२३४५६७८९'],
  ['ar', 'noto-naskh-arabic/400Regular/NotoNaskhArabic_400Regular.ttf', '٠١٢٣٤٥٦٧٨٩'],
];

const guides = {};
for (const [ch, strokes] of Object.entries(LATIN)) guides[ch] = [1, strokes.map(flatten)];

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, pipe: true, timeout: 15000,
});
try {
  const page = await browser.newPage();
  for (const [lang, file, digits] of jobs) {
    const chars = [...read(`src/content/alphabet.${lang}.json`).groups.flatMap((g) => g.letters.map((l) => l[0])), ...digits];
    Object.assign(guides, await page.evaluate(skeletons, lang, font(file), chars));
  }
} finally {
  await browser.close();
}
const round = (n) => Math.round(n * 10) / 10;
for (const g of Object.values(guides)) g[1] = g[1].map((s) => s.map((p) => p.map(round)));
fs.writeFileSync(path.join(root, 'src/content/guides.json'), JSON.stringify(guides));
console.log(`${Object.keys(guides).length} guides`);

/** Runs in the browser: draw each glyph, thin it to one-pixel lines, follow the lines. */
async function skeletons(lang, b64, chars) {
  const face = new FontFace('G' + lang, `url(data:font/ttf;base64,${b64})`);
  document.fonts.add(await face.load());
  const N = 240;
  const out = {};
  for (const ch of chars) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = N * 3;
    const c = cv.getContext('2d', { willReadFrequently: true });
    const draw = (size, x, y) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, N * 3, N * 3);
      c.fillStyle = '#000'; c.font = `${size}px G${lang}`; c.textBaseline = 'alphabetic';
      // A no-break space carries combining signs, so no dotted placeholder circle is drawn.
      c.fillText(/^\p{M}$/u.test(ch) ? '\u00a0' + ch : ch, x, y);
    };
    const box = () => {
      const d = c.getImageData(0, 0, N * 3, N * 3).data;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < N * 3; y++) for (let x = 0; x < N * 3; x++) if (d[(y * N * 3 + x) * 4] < 128) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    };
    draw(200, N, N * 2);
    const b = box();
    if (b.w <= 0) throw new Error('No glyph for ' + ch);
    // Signs that attach to a letter are small; do not blow them up to full size.
    const fit = Math.min((N * 0.8) / Math.max(b.w, b.h), 2.2);
    draw(200 * fit, N, N * 2);
    const b2 = box();
    const img = c.getImageData(b2.x0 - (N - b2.w) / 2, b2.y0 - (N - b2.h) / 2, N, N).data;
    const g = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) g[i] = img[i * 4] < 128 ? 1 : 0;

    // Dots (র, ب, ज़ ...) would thin away to almost nothing, so they are taken out first.
    const dots = [];
    const seen = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      if (!g[i] || seen[i]) continue;
      const blob = [i];
      seen[i] = 1;
      for (let k = 0; k < blob.length; k++) for (const q of [-1, 1, -N, N, N + 1, N - 1, 1 - N, -1 - N].map((o) => blob[k] + o))
        if (g[q] && !seen[q]) { seen[q] = 1; blob.push(q); }
      const xs = blob.map((k) => k % N), ys = blob.map((k) => Math.floor(k / N));
      const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
      // Solid and small; rings such as ঃ are hollow and stay lines.
      if (Math.max(w, h) > N * 0.24 || blob.length < w * h * 0.45) continue;
      const mean = (a) => (a.reduce((p, v) => p + v, 0) / a.length / N) * 100;
      dots.push([[mean(xs), mean(ys)]]);
      for (const k of blob) g[k] = 0;
    }

    // Zhang-Suen thinning
    const nb = (i) => [i - N, i - N + 1, i + 1, i + N + 1, i + N, i + N - 1, i - 1, i - N - 1];
    for (let changed = true; changed;) {
      changed = false;
      for (const step of [0, 1]) {
        const kill = [];
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
          const i = y * N + x;
          if (!g[i]) continue;
          const p = nb(i).map((k) => g[k]);
          const sum = p.reduce((a, v) => a + v, 0);
          if (sum < 2 || sum > 6) continue;
          let t = 0;
          for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) t++;
          if (t !== 1) continue;
          if (step === 0 ? p[0] * p[2] * p[4] || p[2] * p[4] * p[6] : p[0] * p[2] * p[6] || p[0] * p[4] * p[6]) continue;
          kill.push(i);
        }
        for (const i of kill) g[i] = 0;
        if (kill.length) changed = true;
      }
    }

    const links = (i) => {
      const n = nb(i);
      // A diagonal that is also reachable through a straight neighbour is not a separate link.
      return n.filter((k, d) => g[k] && (d % 2 === 0 || (!g[n[d - 1]] && !g[n[(d + 1) % 8]])));
    };
    const trace = () => {
      const px = [];
      for (let i = 0; i < N * N; i++) if (g[i]) px.push(i);
      const deg = new Map(px.map((i) => [i, links(i).length]));
      const used = new Set();
      const key = (a, z) => (a < z ? a + '_' + z : z + '_' + a);
      const lines = [];
      const follow = (from, to) => {
        const line = [from, to];
        used.add(key(from, to));
        for (let prev = from, cur = to; deg.get(cur) === 2;) {
          const nx = links(cur).find((k) => k !== prev && !used.has(key(cur, k)));
          if (nx === undefined) break;
          used.add(key(cur, nx)); line.push(nx); prev = cur; cur = nx;
        }
        return line;
      };
      for (const i of px) if (deg.get(i) !== 2) {
        if (deg.get(i) === 0) lines.push([i]);
        for (const k of links(i)) if (!used.has(key(i, k))) lines.push(follow(i, k));
      }
      for (const i of px) for (const k of links(i)) if (!used.has(key(i, k))) lines.push(follow(i, k)); // closed loops
      return { lines, deg };
    };
    // Remove short whiskers that thinning leaves at corners and stroke ends.
    let t = trace();
    for (let round = 0; round < 4; round++) {
      const spur = t.lines.filter((l) => l.length > 1 && l.length < N * 0.055 && t.deg.get(l[0]) !== t.deg.get(l.at(-1)) && Math.min(t.deg.get(l[0]), t.deg.get(l.at(-1))) === 1 && Math.max(t.deg.get(l[0]), t.deg.get(l.at(-1))) > 2);
      if (!spur.length) break;
      for (const l of spur) for (const i of l) if (t.deg.get(i) <= 2) g[i] = 0;
      t = trace();
    }
    const simplify = (pts, eps) => {
      if (pts.length < 3) return pts;
      const [a, z] = [pts[0], pts.at(-1)];
      const L = Math.hypot(z[0] - a[0], z[1] - a[1]);
      let far = 0, at = 0;
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const d = L < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((z[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (z[1] - a[1])) / L;
        if (d > far) { far = d; at = i; }
      }
      return far <= eps ? [a, z] : [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
    };
    const lines = t.lines.map((l) => l.map((i) => [((i % N) / N) * 100, (Math.floor(i / N) / N) * 100]))
      // Joins between two nearby junctions are noise, single pixels are real dots.
      .filter((l) => l.length === 1 || l.length > 4)
      .map((l) => simplify(l, 0.6));
    out[ch] = [0, [...lines, ...dots]];
  }
  return out;
}
