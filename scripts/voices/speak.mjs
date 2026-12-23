/**
 * Reads every text of a language with the Kokoro voice (hexgrad, Apache 2.0) at 0.85 speed (and at 0.8 and 0.9 for what build.mjs found unclear), into
 * voice-cache/model-<lang>/. build.mjs then keeps the takes a speech recogniser understands.
 *
 *   node scripts/voices/speak.mjs en      (en or hi)
 *
 * sherpa-onnx 2 no longer reads text for Kokoro itself, and its version 1.13 garbles the text the
 * recogniser hears in non-Latin letters; the two cannot share one process. So this step runs alone,
 * with version 1.13 kept outside the app:   cd voice-cache/tools; npm install sherpa-onnx-node@1.13.8
 * Model: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2
 * Stops and starts again where it was.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { voiceTexts } from '../voice-texts.mjs';
import { write } from './wav.mjs';

const LANG = process.argv[2];
// Kokoro speakers: 3 is af_heart (American English), 31 is hf_alpha (Hindi). See the model's README.
const VOICE = { en: { sid: 3, lang: 'en-us', lexicon: 'lexicon-us-en.txt', end: '.' }, hi: { sid: 31, lang: 'hi', lexicon: '', end: '।' } }[LANG];
if (!VOICE) { console.error('Language: en or hi'); process.exit(1); }
const root = new URL('../../', import.meta.url);
const path = (u) => decodeURIComponent(new URL(u, root).pathname).replace(/^\/(\w:)/, '$1');
const so = createRequire(path('voice-cache/tools/package.json'))('sherpa-onnx-node');
const k = path('voice-cache/models/kokoro-int8-multi-lang-v1_0/');
const tts = new so.OfflineTts({ model: { kokoro: { model: `${k}model.int8.onnx`, voices: `${k}voices.bin`, tokens: `${k}tokens.txt`, dataDir: `${k}espeak-ng-data`,
  lexicon: VOICE.lexicon && `${k}${VOICE.lexicon}`, lang: VOICE.lang, lengthScale: 1 }, numThreads: 3, provider: 'cpu' }, maxNumSentences: 1 });

const SPEEDS = [0.85, 0.8, 0.9];
const out = path(`voice-cache/model-${LANG}/`);
fs.mkdirSync(out, { recursive: true });
const texts = voiceTexts(LANG);
// The other speeds only for the texts build.mjs found unclear at the first one.
const retryFile = path(`voice-cache/retry-${LANG}.json`);
const retry = new Set(fs.existsSync(retryFile) ? JSON.parse(fs.readFileSync(retryFile, 'utf8')) : []);
let made = 0;
for (const [i, [text, read]] of texts.entries()) {
  const name = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
  const said = read.replace(/"/g, '').replace(/,$/, '');
  for (const speed of retry.has(text) ? SPEEDS : SPEEDS.slice(0, 1)) {
    const file = `${out}${name}-${speed}.wav`;
    if (fs.existsSync(file)) continue;
    const g = tts.generate({ text: /[।?!.]$/.test(said) ? said : `${said}${VOICE.end}`, sid: VOICE.sid, speed });
    write(file, g.samples, g.sampleRate);
    made++;
  }
  if (i % 25 === 0) console.log(`${i}/${texts.length}`);
}
console.log(`${LANG}: ${made} takes made.`);
