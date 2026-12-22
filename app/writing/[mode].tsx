import { Redirect, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useStrokes, Workspace } from '../../src/components/board/Workspace';
import { useElapsed } from '../../src/components/learn';
import { Mascot } from '../../src/components/Mascot';
import { Bar, Button, IconButton, Screen, Tap, Txt, useSize } from '../../src/components/ui';
import { C, FONT, LANG_INFO } from '../../src/constants/theme';
import { lettersOf, sentences, words } from '../../src/content';
import dotsJson from '../../src/content/dots.json';
import { DIGIT_CHARS, guideFor } from '../../src/content/guides';
import { scoreOf } from '../../src/core/games';
import { toDigits } from '../../src/core/text';
import { checkTrace, toSvgPath, type TraceResult } from '../../src/core/tracing';
import { getRepo } from '../../src/database';
import { play, say } from '../../src/services/audio';
import { useApp, useLearningLang } from '../../src/stores/app';
import type { Lang, MascotState, Point } from '../../src/types';

const TITLES = { letters: 'writeLetters', numbers: 'writeNumbers', copy: 'writeCopy', words: 'writeWords', sentences: 'writeSentences', free: 'writeFree', dots: 'connectDots' } as const;
type Mode = keyof typeof TITLES;
/** Letters to finish before the lesson counts as complete. */
const GOAL = 5;

export default function Writing() {
  const { t } = useTranslation();
  const { mode, char } = useLocalSearchParams<{ mode: string; char?: string }>();
  const lang = useLearningLang();
  if (!(mode in TITLES)) return <Redirect href="/writing" />;
  const m = mode as Mode;
  return (
    <Screen title={t(TITLES[m])}>
      {m === 'dots' ? <Dots lang={lang} /> : m === 'free' ? <Free lang={lang} /> : m === 'words' || m === 'sentences' ? <Lines mode={m} lang={lang} /> : <Trace mode={m} lang={lang} start={char} />}
    </Screen>
  );
}

function Trace({ mode, lang, start }: { mode: 'letters' | 'numbers' | 'copy'; lang: Lang; start?: string }) {
  const { t } = useTranslation();
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const history = useStrokes();
  // A digit from the number screen may belong to another script than the learning language.
  const digits = Object.values(DIGIT_CHARS).find((d) => start !== undefined && d.includes(start)) ?? DIGIT_CHARS[lang];
  const chars = mode === 'numbers' ? digits : lettersOf(lang).map((l) => l.char);
  const [at, setAt] = useState(Math.max(0, chars.indexOf(start ?? '')));
  const [result, setResult] = useState<TraceResult | null>(null);
  const [passed, setPassed] = useState(0);
  const scores = useRef<number[]>([]);
  const char = chars[at]!;
  const guide = guideFor(char);
  if (!guide) return null;

  const go = (i: number) => { setAt((i + chars.length) % chars.length); history.reset(); setResult(null); void say(chars[(i + chars.length) % chars.length]!, lang); };
  const check = () => {
    // Copying is freehand, so it is judged more generously than tracing.
    const r = checkTrace(guide, history.strokes.filter((s) => !s.erase).map((s) => s.points), mode === 'copy' ? 14 : 9);
    setResult(r);
    play(r.passed ? 'correct' : 'retry');
    if (!r.passed) return;
    scores.current.push(r.score);
    setPassed(passed + 1);
    if (scores.current.length === GOAL) {
      void finish(`${lang}.writing.${mode}`, { score: scores.current.reduce((a, b) => a + b, 0) / GOAL, seconds: time.seconds() });
      scores.current = [];
      time.restart();
    }
  };
  const mood: MascotState = result ? (result.passed ? 'celebrating' : 'encouraging') : 'idle';
  const hint = result ? (result.passed ? (result.hint === 'direction' ? t('startAtGreen') : t('greatJob')) : t('goodTry')) : mode === 'copy' ? t('i_copy') : guide.ordered ? t('startAtGreen') : t('followDots');
  return (
    <View style={{ gap: 14 }}>
      <Bar value={(passed % GOAL || (passed ? GOAL : 0)) / GOAL} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Mascot id={LANG_INFO[lang].mascot} size={72} state={mood} />
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite"><Txt size={18}>{hint}</Txt></View>
        {mode === 'copy' ? <Txt center size={64} style={{ fontFamily: FONT.body[lang] }}>{char}</Txt> : null}
        <IconButton icon="🔊" size={50} label={t('listen')} onPress={() => void say(char, lang)} />
      </View>
      <Workspace key={char} history={history} guide={mode === 'copy' ? null : guide} pen={mode === 'copy' ? 5 : 7} label={`${t('trace')}: ${char}`} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {result?.passed
          ? <Button title={t('next')} onPress={() => go(at + 1)} style={{ flex: 1 }} />
          : <Button icon="✨" title={t('check')} disabled={!history.canUndo} onPress={check} style={{ flex: 1 }} />}
        {result && !result.passed ? <Button kind="soft" title={t('retry')} onPress={() => { history.reset(); setResult(null); }} style={{ flex: 1 }} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {chars.map((c, i) => (
          <Tap key={c} label={c} selected={i === at} onPress={() => go(i)} style={{ width: 52, height: 56, borderRadius: 16, backgroundColor: i === at ? C.purple : C.white, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
            <Txt center size={22} color={i === at ? C.white : C.ink}>{c}</Txt>
          </Tap>
        ))}
      </ScrollView>
    </View>
  );
}

/** Words and sentences are written over pale text. They are saved, not graded. */
function Lines({ mode, lang }: { mode: 'words' | 'sentences'; lang: Lang }) {
  const { t } = useTranslation();
  const child = useApp((s) => s.child)!;
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const history = useStrokes();
  const { scale } = useSize();
  const items = mode === 'words' ? words.map((w) => w.text[lang]) : sentences[lang].map((s) => s.text);
  const [at, setAt] = useState(0);
  const text = items[at % items.length]!;
  const save = async () => {
    await getRepo().saveArt(child.id, 'writing', null, history.strokes);
    play('correct');
    if ((at + 1) % 3 === 0) { await finish(`${lang}.writing.${mode}`, { score: 100, seconds: time.seconds() }); time.restart(); }
    history.reset();
    setAt(at + 1);
  };
  const size = mode === 'words' ? (text.length > 7 ? 54 : 74) : 40;
  return (
    <View style={{ gap: 14 }}>
      <Bar value={(at % 3) / 3} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Txt size={24} style={{ flex: 1 }}>{text}</Txt>
        <IconButton icon="🔊" label={t('listen')} onPress={() => void say(text, lang)} />
      </View>
      <Workspace key={at} history={history} ratio={mode === 'words' ? 0.55 : 0.8} maxSize={700} pen={mode === 'words' ? 2.6 : 1.8} label={text}
        behind={<Txt center size={size / scale} color="#CFC5EE" style={{ fontFamily: FONT.body[lang] }}>{text}</Txt>} />
      <Button title={t('done')} disabled={!history.canUndo} onPress={() => void save()} />
    </View>
  );
}

function Free({ lang }: { lang: Lang }) {
  const { t } = useTranslation();
  const child = useApp((s) => s.child)!;
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const history = useStrokes();
  const [saved, setSaved] = useState(0);
  const save = async () => {
    await getRepo().saveArt(child.id, 'writing', null, history.strokes);
    setSaved(history.strokes.length);
    await finish(`${lang}.writing.free`, { score: 100, seconds: time.seconds() });
    time.restart();
  };
  const isSaved = saved > 0 && saved === history.strokes.length;
  return (
    <View style={{ gap: 14 }}>
      <Workspace history={history} palette pen={3} label={t('writeFree')} />
      <Button title={isSaved ? `✓ ${t('artSaved')}` : t('save')} disabled={!history.canUndo || isSaved} onPress={() => void save()} />
    </View>
  );
}

const PICTURES = dotsJson as unknown as { id: string; emoji: string; dots: Point[] }[];
function Dots({ lang }: { lang: Lang }) {
  const { t } = useTranslation();
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const { content, height } = useSize();
  const [pic, setPic] = useState(0);
  const [next, setNext] = useState(0);
  const mistakes = useRef(0);
  const p = PICTURES[pic]!;
  const size = Math.min(content - 32, 520, height * 0.6);
  const full = next === p.dots.length;
  const tap = (i: number) => {
    if (i !== next) { if (i > next) { mistakes.current++; play('retry'); } return; }
    play('pop');
    setNext(next + 1);
    if (next + 1 === p.dots.length) {
      void finish(`${lang}.writing.dots`, { score: scoreOf(p.dots.length, mistakes.current), seconds: time.seconds() });
      mistakes.current = 0;
    } else void say(String(next + 1), lang);
  };
  return (
    <View style={{ gap: 14 }}>
      <Txt center>{full ? `${t('greatJob')} ${p.emoji}` : t('connectDotsHint')}</Txt>
      <View style={{ width: size, height: size, alignSelf: 'center', backgroundColor: C.white, borderRadius: 26, borderWidth: 3, borderColor: C.lilac, direction: 'ltr' }}>
        <Svg width={size - 6} height={size - 6} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Path d={toSvgPath(p.dots.slice(0, next)) + (full ? ' Z' : '')} stroke={C.purple} strokeWidth={2} strokeLinejoin="round" fill={full ? C.yellow : 'none'} />
          {p.dots.map((d, i) => <Circle key={i} cx={d[0]} cy={d[1]} r={5} fill={i < next ? C.purple : i === next ? C.green : '#D7CDF4'} />)}
        </Svg>
        {p.dots.map((d, i) => (
          <Tap key={i} silent label={toDigits(i + 1, lang)} onPress={() => tap(i)}
            style={{ position: 'absolute', width: 44, height: 44, left: (d[0] / 100) * (size - 6) - 22, top: (d[1] / 100) * (size - 6) - 22, alignItems: 'center', justifyContent: 'center' }}>
            <Txt center size={15} color={i <= next ? C.white : C.ink}>{toDigits(i + 1, lang)}</Txt>
          </Tap>
        ))}
      </View>
      <Button title={t('next')} kind={full ? 'main' : 'soft'} onPress={() => { setPic((pic + 1) % PICTURES.length); setNext(0); mistakes.current = 0; time.restart(); }} />
    </View>
  );
}
