/**
 * Builds the recorded Bengali voice of the app: src/assets/voice/bn/*.mp3 and src/services/audio/voices.ts.
 *
 * - Words and letters: recordings by native speakers (download.mjs). Only the files present are used.
 * - Sentences, poem lines and stories: the Bengali VITS voice by mobassir94 (Apache 2.0), checked with a
 *   Bengali speech recogniser. A take the recogniser does not understand well is left out.
 * Everything else is read by the device's own voice, as before.
 *
 * Models (once, about 200 MB), into voice-cache/models/:
 *   https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-coqui-bn-custom_female.tar.bz2
 *   https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-streaming-zipformer-bn-vosk-2026-02-09.tar.bz2
 * Usage: node scripts/voices/build.mjs
 */
import { Mp3Encoder } from '@breezystack/lamejs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { voiceTexts } from '../voice-texts.mjs';
import { load, resample, tidy } from './wav.mjs';

const RATE = 22050;
const root = new URL('../../', import.meta.url);
const at = (p) => new URL(p, root);
const models = at('voice-cache/models/');
const out = at('src/assets/voice/bn/');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

function mp3(samples) {
  const enc = new Mp3Encoder(1, RATE, 48);
  const pcm = Int16Array.from(samples, (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767))));
  const parts = [];
  for (let i = 0; i < pcm.length; i += 1152) parts.push(enc.encodeBuffer(pcm.subarray(i, i + 1152)));
  parts.push(enc.flush());
  return Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
}

/** Folds spellings the recogniser does not tell apart, so only real mistakes count. */
const plain = (s) => s.normalize('NFC').replace(/[^\u0980-\u09ff]/g, '').replace(/[ঊ]/g, 'উ').replace(/ী/g, 'ি').replace(/ূ/g, 'ু').replace(/ঈ/g, 'ই')
  .replace(/ণ/g, 'ন').replace(/[শষ]/g, 'স').replace(/য(?!\u09bc)/g, 'জ').replace(/ঁ/g, '').replace(/ড\u09bc/g, 'র');
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

const texts = voiceTexts('bn');
const files = {};
const save = (text, samples) => {
  const name = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
  fs.writeFileSync(new URL(`${name}.mp3`, out), mp3(samples));
  files[text] = name;
};

// 1. Native speakers.
const human = at('voice-cache/human-bn/');
const heard = (w) => new URL(`${Buffer.from(w.normalize('NFC')).toString('hex')}.wav`, human);
let people = 0;
for (const [text, read] of texts) {
  const w = [text, read].map((x) => x.replace(/["।.!?,]/g, '')).find((x) => fs.existsSync(heard(x)));
  if (!w) continue;
  const a = load(heard(w));
  save(text, tidy(resample(a.x, a.rate, RATE), RATE));
  people++;
}

// 2. Longer texts from the voice model, kept only if the recogniser understands them.
let model = 0;
const rejected = [];
const tts = fs.existsSync(new URL('vits-coqui-bn-custom_female/model.onnx', models));
if (tts) {
  const so = createRequire(import.meta.url)('sherpa-onnx-node');
  const m = new URL('vits-coqui-bn-custom_female/', models).pathname.replace(/^\/(\w:)/, '$1');
  const a = new URL('sherpa-onnx-streaming-zipformer-bn-vosk-2026-02-09/', models).pathname.replace(/^\/(\w:)/, '$1');
  const voice = new so.OfflineTts({ model: { vits: { model: `${m}model.onnx`, tokens: `${m}tokens.txt`, lexicon: '', dataDir: '', noiseScale: 0.4, noiseScaleW: 0.5, lengthScale: 1 }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 });
  const ear = new so.OnlineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: `${a}encoder.onnx`, decoder: `${a}decoder.onnx`, joiner: `${a}joiner.onnx` }, tokens: `${a}tokens.txt`, numThreads: 2, provider: 'cpu' } });
  for (const [text, read] of texts) {
    // Words with no native recording are made too, but a short word must be understood almost perfectly.
    if (files[text] || [...text].length <= 2 || /^[\d\u09e6-\u09ef]+$/.test(text)) continue;
    const short = read.split(' ').length < 3;
    const goal = plain(read);
    let best = null;
    for (const speed of [0.85, 0.8, 0.9]) {
      const g = voice.generate({ text: /[।?!]$/.test(read) ? read.replace(/"/g, '') : `${read.replace(/"/g, '').replace(/,$/, '')}।`, sid: 0, speed });
      const x = tidy(resample(g.samples, g.sampleRate, RATE), RATE);
      const s = ear.createStream();
      s.acceptWaveform({ sampleRate: RATE, samples: x });
      s.acceptWaveform({ sampleRate: RATE, samples: new Float32Array(RATE) });
      while (ear.isReady(s)) ear.decode(s);
      const e = distance(goal, plain(ear.getResult(s).text)) / goal.length;
      if (!best || e < best.e) best = { e, x };
      if (e <= 0.08) break;
    }
    if (best.e <= (short ? 0.1 : 0.2)) { save(text, best.x); model++; } else rejected.push(`${best.e.toFixed(2)} ${read}`);
  }
} else console.log('No voice model in voice-cache/models: only native-speaker recordings are used.');

const lines = Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([text, name]) => `    ${JSON.stringify(text)}: require('../../assets/voice/bn/${name}.mp3'),`);
fs.writeFileSync(at('src/services/audio/voices.ts'), `// Made by scripts/voices/build.mjs. Do not edit.
import type { Lang } from '../../types';

export const voices: Partial<Record<Lang, Record<string, number>>> = {
  bn: {
${lines.join('\n')}
  },
};
`);
const kb = fs.readdirSync(out).reduce((n, f) => n + fs.statSync(new URL(f, out)).size, 0) / 1024;
console.log(`Native speakers: ${people}. Voice model: ${model}. Left to the device: ${texts.length - people - model}. Size: ${kb.toFixed(0)} KB.`);
if (rejected.length) console.log(`Not understood well enough, left to the device:\n${rejected.join('\n')}`);
