/** Pieces shared by lessons and games. */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { C, LANG_INFO, R, V } from '../constants/theme';
import { scoreOf, starsFor } from '../core/games';
import type { Question, Visual } from '../core/questions';
import { hush, play, say } from '../services/audio';
import { useApp, useLearningLang } from '../stores/app';
import type { MascotState } from '../types';
import { Star } from './Art';
import { Mascot } from './Mascot';
import { Bar, Bouncy, Button, Card, Emoji, goBack, IconButton, Tap, Txt, useSize } from './ui';

/** Seconds since the activity started (or was restarted). */
export function useElapsed() {
  const from = useRef<number | null>(null);
  useEffect(() => { from.current = Date.now(); }, []);
  return { seconds: () => (from.current === null ? 0 : (Date.now() - from.current) / 1000), restart: () => { from.current = Date.now(); } };
}

/** Each answer has its own edge colour, so "the pink one" means something to a child who cannot read. */
const ANSWER_EDGE = [V.blue, V.pink, V.orange, V.purple];

export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export function ShapeIcon({ id, size = 80, color = C.purple }: { id: string; size?: number; color?: string }) {
  const p = { fill: color, stroke: C.purpleDark, strokeWidth: 3, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {id === 'circle' && <Circle cx="50" cy="50" r="42" {...p} />}
      {id === 'square' && <Rect x="12" y="12" width="76" height="76" {...p} />}
      {id === 'rectangle' && <Rect x="5" y="26" width="90" height="48" {...p} />}
      {id === 'triangle' && <Path d="M50 10 L92 86 L8 86 Z" {...p} />}
      {id === 'oval' && <Ellipse cx="50" cy="50" rx="45" ry="28" {...p} />}
      {id === 'diamond' && <Path d="M50 6 L84 50 L50 94 L16 50 Z" {...p} />}
      {id === 'star' && <Path d="M50 6 L63 37 L96 40 L71 62 L79 94 L50 77 L21 94 L29 62 L4 40 L37 37 Z" {...p} />}
      {id === 'heart' && <Path d="M50 88 C-10 48 18 6 50 32 C82 6 110 48 50 88 Z" {...p} />}
    </Svg>
  );
}

function VisualView({ v, big }: { v: Visual; big?: boolean }) {
  const learning = useLearningLang();
  return (
    <>
      {v.emoji ? <Emoji photo={v.photo} size={v.emoji.length > 24 ? 30 : big ? 54 : 48}>{v.emoji}</Emoji> : null}
      {v.shape ? <ShapeIcon id={v.shape} size={72} /> : null}
      {v.color ? <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: v.color, borderWidth: 3, borderColor: C.line }} /> : null}
      {v.text ? <Txt center size={big ? (v.text.length > 26 ? 21 : 32) : v.text.length > 12 ? 21 : 34} style={learning === 'ar' && /[\u0600-\u06ff]/.test(v.text) ? { writingDirection: 'rtl' } : undefined}>{v.text}</Txt> : null}
    </>
  );
}

export function QuestionRunner({ questions, onDone }: { questions: Question[]; onDone(score: number): void }) {
  const { t } = useTranslation();
  const lang = useLearningLang();
  const { content } = useSize();
  const [at, setAt] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const mistakes = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q = questions[at]!;

  useEffect(() => {
    if (q.speech) void say(q.speech, lang);
    return hush;
  }, [q, lang]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const pick = (i: number) => {
    if (right || wrong.includes(i)) return;
    if (i !== q.answer) {
      play('retry');
      mistakes.current++;
      setWrong([...wrong, i]);
      return;
    }
    play('correct');
    setRight(true);
    timer.current = setTimeout(() => {
      if (at + 1 === questions.length) return onDone(scoreOf(questions.length, mistakes.current));
      setAt(at + 1);
      setWrong([]);
      setRight(false);
    }, 850);
  };

  const mood: MascotState = right ? 'celebrating' : wrong.length ? 'encouraging' : 'thinking';
  const textual = q.options.some((o) => (o.text?.length ?? 0) > 12);
  const cell = textual ? content - 32 : Math.floor((content - 32 - 14) / 2);
  return (
    <View style={{ gap: 16 }}>
      <Bar value={(at + (right ? 1 : 0)) / questions.length} />
      <Card style={{ alignItems: 'center', gap: 8 }}>
        <Mascot id={LANG_INFO[lang].mascot} state={mood} size={112} />
        {q.prompt.i18n ? <Txt center size={20}>{t(q.prompt.i18n.key, q.prompt.i18n.params ?? {})}</Txt> : null}
        <VisualView v={q.prompt} big />
        {q.speech ? <IconButton icon="🔊" label={t('listen')} onPress={() => void say(q.speech!, lang)} /> : null}
        <View accessibilityLiveRegion="polite">
          <Txt center size={17} color={right ? C.green : C.purpleDark}>{right ? t('greatJob') : wrong.length ? t('goodTry') : ' '}</Txt>
        </View>
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
        {q.options.map((o, i) => {
          const good = right && i === q.answer;
          return (
            <Tap key={`${at}-${i}`} testID="answer" silent disabled={wrong.includes(i)} label={o.text ?? o.emoji ?? `${i + 1}`} onPress={() => pick(i)}
              style={{ width: cell, minHeight: textual ? 68 : 124, borderRadius: R.l, borderWidth: 4, borderBottomWidth: 9, borderColor: good ? C.green : ANSWER_EDGE[i % 4], backgroundColor: good ? '#B9F2D3' : C.white, alignItems: 'center', justifyContent: 'center', padding: 10 }}>
              <VisualView v={o} />
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

export function Result({ score, onAgain }: { score: number; onAgain(): void }) {
  const { t } = useTranslation();
  const lang = useLearningLang();
  const stars = starsFor(score);
  return (
    <View style={{ alignItems: 'center', gap: 16, paddingTop: 10 }}>
      <Mascot id={LANG_INFO[lang].mascot} state="celebrating" size={190} />
      <Txt heading center size={30}>{t('greatJob')}</Txt>
      <View accessibilityLabel={`${stars}/3`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        {[0, 1, 2].map((i) => <Bouncy key={i} delay={250 + i * 350}><Star size={i === 1 ? 92 : 72} empty={i >= stars} /></Bouncy>)}
      </View>
      <Txt center size={20}>{`${t('score')}: ${score}%`}</Txt>
      <Button title={t('playAgain')} icon="🔁" onPress={onAgain} style={{ alignSelf: 'stretch' }} />
      <Button title={t('back')} kind="soft" onPress={goBack} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

/** Questions → result → again, with progress saved once per run. */
export function QuizLesson({ lessonId, make }: { lessonId: string; make(seed: number): Question[] }) {
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const [run, setRun] = useState(() => { const seed = newSeed(); return { seed, questions: make(seed), score: null as number | null }; });
  if (run.score !== null)
    return <Result score={run.score} onAgain={() => { const seed = newSeed(); time.restart(); setRun({ seed, questions: make(seed), score: null }); }} />;
  return (
    <QuestionRunner key={run.seed} questions={run.questions} onDone={(score) => {
      // Saved first: a result the child has seen must not be lost when the app closes.
      finish(lessonId, { score, seconds: time.seconds() }).catch((e) => console.warn(e)).finally(() => setRun({ ...run, score }));
    }} />
  );
}
