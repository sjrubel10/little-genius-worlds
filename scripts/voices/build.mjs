/**
 * Builds the recorded voice of one language: src/assets/voice/<lang>/*.mp3 and src/services/audio/voices/<lang>.ts.
 *
 *   node scripts/voices/build.mjs en        (bn, en, ar or hi; default bn)
 *
 * 1. Words: recordings by native speakers (find.mjs, download.mjs). Only the files present are used.
 * 2. Everything else, and words nobody recorded: a voice model, checked with a speech recogniser.
 *    A take the recogniser does not understand well is left out and the device's own voice reads it.
 *
 * Models, into voice-cache/models/ (from https://github.com/k2-fsa/sherpa-onnx/releases):
 *   bn: tts-models/vits-coqui-bn-custom_female (mobassir94, Apache 2.0)
 *       asr-models/sherpa-onnx-streaming-zipformer-bn-vosk-2026-02-09
 *   en, hi: tts-models/kokoro-int8-multi-lang-v1_0 (hexgrad, Apache 2.0); run speak.mjs first
 *   ar: no voice model; only native speakers. (Free Piper voices for Hindi and Arabic are non-commercial
 *       or have no licence for their data, so they are not used.)
 *   en, hi, ar are checked with asr-models/sherpa-onnx-whisper-small.
 */
import { Mp3Encoder } from '@breezystack/lamejs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { voiceTexts } from '../voice-texts.mjs';
import { load, resample, tidy } from './wav.mjs';

const LANG = process.argv[2] ?? 'bn';
const RATE = 22050;
const root = new URL('../../', import.meta.url);
const at = (p) => new URL(p, root);
const path = (u) => decodeURIComponent(u.pathname).replace(/^\/(\w:)/, '$1');
const models = at('voice-cache/models/');
const out = at(`src/assets/voice/${LANG}/`);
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

const texts = voiceTexts(LANG);
// What the recogniser writes as digits is compared as words.
const numberWords = new Map(texts.filter(([t]) => /^\d+$/.test(t)).map(([t, r]) => [t, r]));
const digitsToWords = (s) => s.replace(/[\u0966-\u096f]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660)
  .replace(/\d+/g, (n) => ` ${numberWords.get(String(Number(n))) ?? n} `);

/** Folds spellings the recogniser does not tell apart, so only real mistakes count. */
const PLAIN = {
  bn: (s) => s.normalize('NFC').replace(/[^\u0980-\u09ff]/g, '').replace(/[ঊ]/g, 'উ').replace(/ী/g, 'ি').replace(/ূ/g, 'ু').replace(/ঈ/g, 'ই')
    .replace(/ণ/g, 'ন').replace(/[শষ]/g, 'স').replace(/য(?!\u09bc)/g, 'জ').replace(/ঁ/g, '').replace(/ড\u09bc/g, 'র'),
  en: (s) => digitsToWords(s).toLowerCase().replace(/[^a-z]/g, ''),
  hi: (s) => digitsToWords(s.normalize('NFC')).replace(/\u093c/g, '').replace(/[ँं]/g, 'ं').replace(/ॉ/g, 'ा').replace(/[^\u0900-\u097f]/g, '').replace(/[।॥]/g, ''),
  ar: (s) => digitsToWords(s.normalize('NFC')).replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[ؤئ]/g, 'ء').replace(/[^\u0621-\u064a]/g, ''),
}[LANG];
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

const files = {};
const save = (text, samples) => {
  const name = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
  fs.writeFileSync(new URL(`${name}.mp3`, out), mp3(samples));
  files[text] = name;
};

// The recogniser that checks every take.
const so = createRequire(import.meta.url)('sherpa-onnx-node');
const dir = (n) => path(new URL(`${n}/`, models));
let listen;
if (LANG === 'bn') {
  const a = dir('sherpa-onnx-streaming-zipformer-bn-vosk-2026-02-09');
  const ear = new so.OnlineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: `${a}encoder.onnx`, decoder: `${a}decoder.onnx`, joiner: `${a}joiner.onnx` }, tokens: `${a}tokens.txt`, numThreads: 2, provider: 'cpu' } });
  listen = (x) => {
    const s = ear.createStream();
    s.acceptWaveform({ sampleRate: RATE, samples: x });
    s.acceptWaveform({ sampleRate: RATE, samples: new Float32Array(RATE) });
    while (ear.isReady(s)) ear.decode(s);
    return ear.getResult(s).text;
  };
} else {
  const w = dir('sherpa-onnx-whisper-small');
  const ear = new so.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { whisper: { encoder: `${w}small-encoder.int8.onnx`, decoder: `${w}small-decoder.int8.onnx`, language: LANG, task: 'transcribe' }, tokens: `${w}small-tokens.txt`, numThreads: 3, provider: 'cpu' } });
  listen = (x) => {
    const s = ear.createStream();
    // Half a second of quiet on both sides: Whisper hears a lone short word better.
    const pad = new Float32Array(RATE / 2);
    s.acceptWaveform({ sampleRate: RATE, samples: Float32Array.from([...pad, ...x, ...pad]) });
    ear.decode(s);
    return ear.getResult(s).text;
  };
}
/** How far what the recogniser heard is from the text: 0 is perfect. A letter may be heard as its name or as itself. */
/** Words a recogniser cannot tell apart when heard alone, so either spelling counts as right. */
const SAME = LANG !== 'en' ? {} : Object.fromEntries('sun son|deer dear|peas peace|pear pair|eye i aye|two to too|four for|eight ate|bean been|whale wail|chilli chili|myna mina|see sea c|bee be b|pee p|tee tea t|why y|you u|oh o|ar are r|cue queue q|jay j|kay k|ay a eh|em m|en n|el l|ex x|ess s|ef f|dee d|ee e|jee g|vee v|zee z|doubleyou w|aitch h|leaf leave|heart hart|hare hair|night knight|rose rows|sail sale|flower flour'
  .split('|').flatMap((g) => { const w = g.split(' '); return w.map((x) => [x, w.filter((y) => y !== x)]); }));
/** Sounds Whisper-small mixes up in Hindi and Arabic (aspiration, retroflex or emphatic consonants,
 *  vowel length), folded together only for the comparison. */
const SOUND = {
  hi: (s) => s.replace(/्/g, '').replace(/[नमणङञ](?=[कखगघचछजझटठडढतथदधपफबभ])/g, 'ं').replace(/[ख]/g, 'क').replace(/[घ]/g, 'ग').replace(/[छ]/g, 'च')
    .replace(/[झ]/g, 'ज').replace(/[टठ]/g, 'त').replace(/[डढ]/g, 'द').replace(/[थ]/g, 'त').replace(/[ध]/g, 'द').replace(/[फ]/g, 'प').replace(/[भ]/g, 'ब')
    .replace(/[शष]/g, 'स').replace(/ण/g, 'न').replace(/ी/g, 'ि').replace(/ू/g, 'ु').replace(/ई/g, 'इ').replace(/ऊ/g, 'उ').replace(/ै/g, 'े').replace(/ौ/g, 'ो').replace(/व/g, 'ब'),
  ar: (s) => s.replace(/ص/g, 'س').replace(/ث/g, 'س').replace(/ض/g, 'د').replace(/ط/g, 'ت').replace(/[ظذ]/g, 'ز').replace(/ح/g, 'ه').replace(/ق/g, 'ك').replace(/[عء]/g, ''),
}[LANG] ?? ((s) => s);
const miss = (text, read, x) => {
  const letter = [...text].length === 1;
  const goals = [PLAIN(read), ...(letter ? [PLAIN(text), ...(LANG === 'hi' ? [PLAIN(text) + 'ा'] : [])] : []), ...(SAME[PLAIN(read)] ?? [])].filter(Boolean).map(SOUND);
  const got = SOUND(PLAIN(listen(x)));
  return { e: Math.min(...goals.map((goal) => distance(goal, got) / goal.length)), got };
};
const limitFor = (text, read) => ([...text].length === 1 ? 0.34 : read.split(' ').length < 3 ? (LANG === 'bn' ? 0.1 : 0.15) : 0.2);
const rejected = [];

// 1. Native speakers. In the newer languages a recording the recogniser cannot follow is left out too
//    (a speaker's accent or a noisy room); Bengali recordings were all checked by ear.
const human = at(`voice-cache/human-${LANG}/`);
const heard = (w) => new URL(`${Buffer.from(w.normalize('NFC')).toString('hex')}.wav`, human);
const heardRaw = (w) => new URL(`${Buffer.from(w).toString('hex')}.wav`, human);
let people = 0;
const reserve = new Map();
const sourcesFile = new URL(`./lingualibre-${LANG}.json`, import.meta.url);
const sources = fs.existsSync(sourcesFile) ? JSON.parse(fs.readFileSync(sourcesFile, 'utf8')) : {};
/** Who recorded the words used, for the credits: speaker → licences. */
const speakers = new Map();
for (const [text, read] of texts) {
  const file = [text, read].map((x) => x.replace(/["।.!?,]/g, '')).flatMap((x) => [heard(x), heardRaw(x)]).find((f) => fs.existsSync(f));
  if (!file) continue;
  const a = load(file);
  const x = tidy(resample(a.x, a.rate, RATE), RATE);
  if (LANG !== 'bn') {
    const { e, got } = miss(text, read, x);
    // A person is trusted a little more than the recogniser: a sound or two off is kept. A take a little
    // further off is kept in reserve, used only if the voice model does no better.
    // Whisper-small hears Hindi and Arabic less well than English, so people there get more room.
    const room = LANG === 'en' ? [0.34, 0.6] : [0.5, 0.75];
    if (e > Math.max(limitFor(text, read), room[0])) { rejected.push(`person ${e.toFixed(2)} ${read}  →  ${got}`); if (e <= room[1]) reserve.set(text, [read, x]); continue; }
  }
  keepPerson(text, read, x);
}
function keepPerson(text, read, x) {
  save(text, x);
  people++;
  const who = sources[text] ?? sources[read];
  if (who) speakers.set(who.speaker, [...new Set([...(speakers.get(who.speaker) ?? []), who.licence])]);
}

// 2. The voice model, kept only if the recogniser understands it.
//    Bengali: the VITS voice by mobassir94 (Apache 2.0), read here.
//    English and Hindi: Kokoro takes made beforehand by speak.mjs (three speeds each).
//    Arabic: no freely licensed voice model was found, so Arabic sentences stay with the device's voice.
const SPEEDS = [0.85, 0.8, 0.9];
let model = 0;
let take = null;
const retry = [];
if (LANG === 'bn' && fs.existsSync(dir('vits-coqui-bn-custom_female'))) {
  const v = dir('vits-coqui-bn-custom_female');
  const voice = new so.OfflineTts({ model: { vits: { model: `${v}model.onnx`, tokens: `${v}tokens.txt`, lexicon: '', dataDir: '', noiseScale: 0.4, noiseScaleW: 0.5, lengthScale: 1 }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 });
  take = (text, read, speed) => {
    const g = voice.generate({ text: /[।?!]$/.test(read) ? read.replace(/"/g, '') : `${read.replace(/"/g, '').replace(/,$/, '')}।`, sid: 0, speed });
    return resample(g.samples, g.sampleRate, RATE);
  };
} else if (fs.existsSync(at(`voice-cache/model-${LANG}/`))) {
  take = (text, read, speed) => {
    const name = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
    const file = at(`voice-cache/model-${LANG}/${name}-${speed}.wav`);
    if (!fs.existsSync(file)) return null;
    const a = load(file);
    return resample(a.x, a.rate, RATE);
  };
}
/** The first sample where sound begins (a 10 ms window louder than 0.02). */
const onset = (x) => {
  const h = Math.round(RATE * 0.01);
  for (let i = 0; i + h <= x.length; i += h) {
    let s = 0;
    for (let j = i; j < i + h; j++) s += x[j] * x[j];
    if (Math.sqrt(s / h) > 0.02) return i;
  }
  return 0;
};
if (take) {
  for (const [text, read] of texts) {
    if (files[text]) continue;
    // Bengali letters come only from people: the Bengali model reads a lone letter badly.
    if (LANG === 'bn' && ([...text].length <= 2 || /^[\d\u09e6-\u09ef]+$/.test(text))) continue;
    let best = null;
    let tried = 0;
    for (const speed of SPEEDS) {
      const raw = take(text, read, speed);
      if (!raw) continue;
      tried++;
      // Kokoro starts a short text with about a tenth of a second of a stray sound ("eight" is heard as
      // "late"), so cuts after the onset are tried too and the clearest wins; the smallest cut on a tie.
      const start = onset(raw);
      for (const cut of LANG === 'bn' ? [0] : [0, 0.07, 0.1, 0.13]) {
        const x = tidy(cut ? raw.slice(start + Math.round(RATE * cut)) : raw, RATE);
        const { e, got } = miss(text, read, x);
        if (!best || e < best.e) best = { e, x, got };
        if (e <= 0.08) break;
      }
      best.tried = tried;
      if (best.e <= 0.08) break;
    }
    if (!best) continue;
    if (best.e > limitFor(text, read) && best.tried < SPEEDS.length) retry.push(text);
    if (best.e <= limitFor(text, read)) { save(text, best.x); model++; } else rejected.push(`model ${best.e.toFixed(2)} ${read}  →  ${best.got}`);
  }
} else console.log(`No voice model for ${LANG} in voice-cache/models: only native-speaker recordings are used.`);
if (LANG !== 'bn') fs.writeFileSync(at(`voice-cache/retry-${LANG}.json`), JSON.stringify(retry));
if (retry.length) console.log(`${retry.length} texts were unclear at the first speed: run speak.mjs ${LANG} and build.mjs ${LANG} again to try the others.`);
for (const [text, [read, x]] of reserve) if (!files[text]) { keepPerson(text, read, x); rejected.push(`person kept from reserve: ${text}`); }
fs.writeFileSync(at(`voice-cache/rejected-${LANG}.txt`), rejected.join('\n') + '\n');

// The app's list: one file per language, and an index of the languages present.
const lines = Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([text, name]) => `  ${JSON.stringify(text)}: require('../../../assets/voice/${LANG}/${name}.mp3'),`);
const lists = at('src/services/audio/voices/');
fs.mkdirSync(lists, { recursive: true });
fs.writeFileSync(new URL(`${LANG}.ts`, lists), `// Made by scripts/voices/build.mjs. Do not edit.\nconst voices: Record<string, number> = {\n${lines.join('\n')}\n};\nexport default voices;\n`);
const langs = ['bn', 'en', 'ar', 'hi'].filter((l) => fs.existsSync(new URL(`${l}.ts`, lists)));
fs.writeFileSync(at('src/services/audio/voices.ts'), `// Made by scripts/voices/build.mjs. Do not edit.
import type { Lang } from '../../types';
${langs.map((l) => `import ${l} from './voices/${l}';`).join('\n')}

export const voices: Partial<Record<Lang, Record<string, number>>> = { ${langs.join(', ')} };
`);
// Credits shown on the parent's About page.
const creditsFile = at('src/content/voice-credits.json');
const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : {};
credits[LANG] = {
  speakers: [...speakers].sort(([a], [b]) => a.localeCompare(b)).map(([name, licences]) => `${name} (${licences.join(', ')})`),
  model: model ? { bn: 'Bengali VITS voice by mobassir94 (Apache 2.0)', en: 'Kokoro by hexgrad (Apache 2.0)', hi: 'Kokoro by hexgrad (Apache 2.0)' }[LANG] : null,
};
fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 1) + '\n');
const kb = fs.readdirSync(out).reduce((n, f) => n + fs.statSync(new URL(f, out)).size, 0) / 1024;
console.log(`${LANG}: native speakers ${people}, voice model ${model}, left to the device ${texts.length - people - model}. Size ${kb.toFixed(0)} KB.`);
