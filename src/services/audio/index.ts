/**
 * Short effects and recorded speech use expo-audio. The device's own voice is only used for texts
 * without a recording (English, Arabic, Hindi, some Bengali texts, and content downloaded later).
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { speechLocale } from '../../core/text';
import type { Lang } from '../../types';
import { voices } from './voices';

const files = {
  tap: require('../../assets/sounds/tap.wav') as number,
  correct: require('../../assets/sounds/correct.wav') as number,
  correct2: require('../../assets/sounds/correct2.wav') as number,
  correct3: require('../../assets/sounds/correct3.wav') as number,
  dance: require('../../assets/sounds/dance.wav') as number,
  retry: require('../../assets/sounds/retry.wav') as number,
  win: require('../../assets/sounds/win.wav') as number,
  pop: require('../../assets/sounds/pop.wav') as number,
};
type File = keyof typeof files;
export type Sound = Exclude<File, 'correct2' | 'correct3'>;
const PRAISE: File[] = ['correct', 'correct2', 'correct3'];
let praise = 0;

export const audioPrefs = { effects: true, voice: true };
const players: Partial<Record<File, AudioPlayer>> = {};

export function initAudio() {
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => undefined);
}

export function play(name: Sound) {
  if (!audioPrefs.effects) return;
  try {
    const file = name === 'correct' ? PRAISE[praise++ % PRAISE.length]! : name;
    // Players are created on first use, so startup stays fast.
    const p = (players[file] ??= createAudioPlayer(files[file]));
    p.seekTo(0).catch(() => undefined);
    p.play();
  } catch {
    // A missing sound must never interrupt a lesson.
  }
}

let missing: (lang: Lang) => void = () => undefined;
export const onVoiceMissing = (cb: typeof missing) => { missing = cb; };

const iso3: Record<Lang, string> = { bn: 'ben', en: 'eng', ar: 'ara', hi: 'hin' };
const speaks = (v: Speech.Voice, lang: Lang) => {
  const code = v.language.toLowerCase().replace('_', '-');
  return code === lang || code.startsWith(`${lang}-`) || code.startsWith(iso3[lang]);
};
/** Prefers a voice in the app's own region, then one that works without internet. */
export function pickVoice(all: Speech.Voice[], lang: Lang): Speech.Voice | undefined {
  const region = speechLocale[lang].toLowerCase();
  const score = (v: Speech.Voice) =>
    (v.language.toLowerCase().replace('_', '-') === region ? 4 : 0) +
    (/network/i.test(v.identifier) ? 0 : 2) +
    (v.quality === Speech.VoiceQuality.Enhanced ? 1 : 0);
  return all.filter((v) => speaks(v, lang)).sort((a, b) => score(b) - score(a))[0];
}

const known = new Map<Lang, { ok: boolean; voice?: string }>();
async function voiceFor(lang: Lang) {
  const seen = known.get(lang);
  if (seen?.ok) return seen;
  const all = await Speech.getAvailableVoicesAsync().catch(() => []);
  const voice = pickVoice(all, lang)?.identifier;
  // An empty list means "unknown" on some devices, so the engine is still given a chance.
  const found = { ok: all.length === 0 || voice !== undefined, voice };
  known.set(lang, found);
  return found;
}
/**
 * Android's engine reads only a bare language ("hi"); a full tag like "hi-IN" is thrown away and the
 * phone's own language is used, which cannot read Hindi or Arabic letters and stays silent.
 */
const engineLanguage = (lang: Lang) => (Platform.OS === 'android' ? lang : speechLocale[lang]);

/** A little brighter than the device's adult voice, but not so high that the words become unclear. */
const PITCH = 1.1;

let speaker: AudioPlayer | null = null;
let endRecording: (() => void) | null = null;
/** Plays one recording. Resolves true when it reached its end. */
function playRecording(file: number): Promise<boolean> {
  return new Promise((resolve) => {
    const player = createAudioPlayer(file);
    speaker = player;
    let over = false;
    const end = (finished: boolean) => {
      if (over) return;
      over = true;
      clearTimeout(limit);
      listener.remove();
      if (speaker === player) { speaker = null; endRecording = null; }
      player.remove();
      resolve(finished);
    };
    // A file that cannot be played must not block a poem or story for ever.
    const limit = setTimeout(() => end(false), 20000);
    const listener = player.addListener('playbackStatusUpdate', (s) => { if (s.didJustFinish) end(true); else if (s.error) end(false); });
    endRecording = () => end(false);
    player.play();
  });
}
/** The files for a text, or null if a part of it has no recording. "A. Apple" is the letter and then the word. */
function recordingsOf(text: string, lang: Lang): number[] | null {
  const known = voices[lang];
  if (!known) return null;
  if (known[text] !== undefined) return [known[text]];
  const parts = text.split('. ').map((p) => known[p]);
  return parts.length > 1 && parts.every((p) => p !== undefined) ? parts : null;
}

let turn = 0;
/** Speaks and resolves true when finished, false when interrupted or unavailable. */
export async function say(text: string, lang: Lang, rate = 0.85): Promise<boolean> {
  const mine = ++turn;
  await Speech.stop().catch(() => undefined);
  endRecording?.();
  if (mine !== turn || !audioPrefs.voice) return false;
  const files = recordingsOf(text, lang);
  if (files) {
    try {
      for (const [i, f] of files.entries()) {
        // A short breath between the letter and its word: "অ ... অজগর".
        if (i) await wait(550);
        if (mine !== turn || !(await playRecording(f)) || mine !== turn) return false;
      }
      return true;
    } catch {
      return false;
    }
  }
  const found = await voiceFor(lang);
  if (!found.ok) {
    missing(lang);
    return false;
  }
  if (mine !== turn) return false;
  return new Promise((resolve) => {
    Speech.speak(text, {
      language: engineLanguage(lang), voice: found.voice, rate, pitch: PITCH,
      onDone: () => resolve(mine === turn),
      onStopped: () => resolve(false),
      onError: () => resolve(false),
    });
  });
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** How a teacher links a letter to its word. Bengali and Arabic use the recorded letter and word with a pause between. */
const LINK: Record<Lang, (char: string, word: string) => string> = {
  en: (_c, w) => `for ${w}`,
  hi: (c, w) => `${c} से ${w}`,
  bn: (_c, w) => w,
  ar: (_c, w) => w,
};

/**
 * Says a letter the way a teacher does with small children: slowly, then a pause, then the word.
 * "A ... for Apple", "অ ... অজগর", "अ ... अ से अनार". Resolves true when all of it was said.
 */
export async function sayLetter(char: string, word: string, lang: Lang): Promise<boolean> {
  if (!(await say(char, lang, 0.6))) return false;
  const mine = turn;
  await wait(750);
  if (mine !== turn) return false;
  return say(LINK[lang](char, word), lang, 0.65);
}

export function hush() {
  turn++;
  endRecording?.();
  Speech.stop().catch(() => undefined);
}
