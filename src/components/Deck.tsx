/**
 * Learning that keeps going on its own: a big card is shown and spoken slowly, a short pause, then the next one.
 * Every few cards a tiny "which one is it?" game checks what was just learned. Children can also tap any tile.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, View } from 'react-native';
import { C, R, V } from '../constants/theme';
import { hush, play } from '../services/audio';
import { useApp } from '../stores/app';
import { Star } from './Art';
import { Bouncy, Button, IconButton, Tap, Txt, useSize } from './ui';

export interface DeckCard {
  key: string;
  /** Read aloud by screen readers and shown in the quiz question. */
  label: string;
  /** The big flash card. */
  face: ReactNode;
  /** Small face for the grid and the quiz answers. */
  tile: ReactNode;
  /** Quiz answer: the picture alone, so the written name does not give the answer away. Defaults to the tile. */
  pick?: ReactNode;
  speak(): Promise<boolean>;
  /** Says the quiz question ("Which one is A?"). */
  ask(): Promise<boolean>;
}

/** Bright card colours that change from card to card, like a picture book. */
export const DECK_COLORS = [V.coral, V.blue, V.green, V.orange, V.purple, V.pink, V.teal, '#D4A20B'];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const PAUSE = 2600;
const QUIZ_EVERY = 5;

export function Deck({ cards, start = 0, onShow, onEnd, columns = 3, background }: {
  cards: DeckCard[]; start?: number; onShow?(i: number): void; onEnd?(): void; columns?: number;
  /** A calm card colour instead of the changing bright ones (the colour lesson shows the colour itself). */
  background?: string;
}) {
  const { t } = useTranslation();
  const { content } = useSize();
  const still = useApp((s) => s.reduceMotion);
  const [at, setAt] = useState(Math.min(start, cards.length - 1));
  const [playing, setPlaying] = useState(true);
  const [quiz, setQuiz] = useState<{ target: number; options: number[] } | null>(null);
  const since = useRef(0);
  const [clock] = useState(() => new Animated.Value(0));

  const show = (i: number) => { setAt(i); onShow?.(i); };
  const advance = () => {
    since.current++;
    if (since.current >= QUIZ_EVERY && cards.length >= 3) {
      since.current = 0;
      // The answer is one of the cards just seen; the two others come from anywhere in the set.
      const recent = Array.from({ length: Math.min(QUIZ_EVERY, at + 1) }, (_, k) => at - k);
      const target = recent[Math.floor(Math.random() * recent.length)]!;
      const others = cards.map((_, i) => i).filter((i) => i !== target).sort(() => Math.random() - 0.5).slice(0, 2);
      setQuiz({ target, options: [target, ...others].sort(() => Math.random() - 0.5) });
      return;
    }
    if (at + 1 < cards.length) return show(at + 1);
    onEnd?.();
    show(0);
  };
  const advanceRef = useRef(advance);
  useEffect(() => { advanceRef.current = advance; });

  // Speak the card; while playing, wait a moment after the voice ends and move on.
  useEffect(() => {
    if (quiz) return;
    let alive = true;
    clock.setValue(0);
    void (async () => {
      // A device voice that never reports its end must not stop the cards.
      await Promise.race([cards[at]!.speak(), wait(15000)]);
      if (!alive || !playing) return;
      Animated.timing(clock, { toValue: 1, duration: PAUSE, easing: Easing.linear, useNativeDriver: false }).start();
      await wait(PAUSE);
      if (alive) advanceRef.current();
    })();
    return () => { alive = false; clock.stopAnimation(); };
  }, [at, playing, quiz, cards, clock]);
  useEffect(() => hush, []);

  const tileSide = Math.floor((content - 32 - 12 * (columns - 1)) / columns);
  return (
    <View style={{ gap: 16 }}>
      {quiz ? (
        <MiniQuiz key={`${quiz.target}-${quiz.options.join()}`} cards={cards} {...quiz} onDone={() => { setQuiz(null); if (at + 1 < cards.length) show(at + 1); else { onEnd?.(); show(0); } }} />
      ) : (
        <>
          <Bouncy key={cards[at]!.key} style={{ borderRadius: R.l, overflow: 'hidden', backgroundColor: background ?? DECK_COLORS[at % DECK_COLORS.length], borderBottomWidth: 9, borderColor: 'rgba(0,0,0,0.18)' }}>
            <Tap testID="deck-card" silent label={cards[at]!.label} onPress={() => { play('pop'); void cards[at]!.speak(); }}
              style={{ alignItems: 'center', paddingVertical: 18, paddingHorizontal: 12, gap: 6 }}>
              {cards[at]!.face}
            </Tap>
            <Animated.View style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.85)', width: clock.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
          </Bouncy>
          <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center', alignItems: 'center' }}>
            <IconButton icon="⏮️" label={t('back')} disabled={at === 0} onPress={() => { since.current = 0; show(at - 1); }} />
            <Button icon={playing ? '⏸️' : '▶️'} title={playing ? t('pause') : t('play')} onPress={() => setPlaying(!playing)} style={{ flex: 1 }} />
            <IconButton icon="⏭️" label={t('next')} onPress={() => advance()} />
          </View>
        </>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {cards.map((c, i) => (
          <Tap key={c.key} silent label={c.label} selected={i === at} onPress={() => { play('pop'); setQuiz(null); since.current = 0; show(i); }}
            style={{
              width: tileSide, height: Math.max(tileSide * 0.9, 84), borderRadius: R.m, alignItems: 'center', justifyContent: 'center',
              backgroundColor: i === at ? C.yellow : C.white, borderWidth: 3, borderBottomWidth: 7,
              borderColor: i === at ? C.gold : DECK_COLORS[i % DECK_COLORS.length], transform: [{ scale: i === at && !still ? 1.04 : 1 }],
            }}>
            {c.tile}
          </Tap>
        ))}
      </View>
    </View>
  );
}

/** "Which one is it?" with three big answers. Wrong answers fade, the right one gets stars. */
function MiniQuiz({ cards, target, options, onDone }: { cards: DeckCard[]; target: number; options: number[]; onDone(): void }) {
  const { t } = useTranslation();
  const { content } = useSize();
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    let alive = true;
    void (async () => {
      await wait(400);
      if (alive) await cards[target]!.ask();
      // Nobody answered: show the answer and carry on, so watching alone still keeps learning going.
      await wait(14000);
      if (alive) setRight(true);
    })();
    return () => { alive = false; };
  }, [cards, target]);
  useEffect(() => {
    if (!right) return;
    const id = setTimeout(() => done.current(), 1600);
    return () => clearTimeout(id);
  }, [right]);
  const pick = (i: number) => {
    if (right || wrong.includes(i)) return;
    if (i !== target) { play('retry'); setWrong([...wrong, i]); return; }
    play('correct');
    setRight(true);
  };
  const side = Math.floor((content - 32 - 24) / 3);
  return (
    <View testID="mini-quiz" style={{ gap: 14, alignItems: 'center', backgroundColor: C.lilac, borderRadius: R.l, padding: 16 }}>
      <Txt heading center size={24}>{t('findIt')}</Txt>
      <Tap silent label={t('listen')} onPress={() => void cards[target]!.ask()} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.white, borderRadius: R.m, paddingHorizontal: 18, paddingVertical: 6 }}>
        <Txt size={26}>🔊</Txt><Txt center size={28}>{cards[target]!.label}</Txt>
      </Tap>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {options.map((i, n) => {
          const good = right && i === target;
          return (
            <Tap key={i} testID="answer" silent label={cards[i]!.label} disabled={wrong.includes(i)} onPress={() => pick(i)}
              style={{
                width: side, height: side * 1.1, borderRadius: R.m, alignItems: 'center', justifyContent: 'center',
                backgroundColor: good ? '#B9F2D3' : C.white, borderWidth: 4, borderBottomWidth: 9,
                borderColor: good ? C.green : DECK_COLORS[(n * 3) % DECK_COLORS.length], opacity: wrong.includes(i) ? 0.35 : 1,
              }}>
              {cards[i]!.pick ?? cards[i]!.tile}
            </Tap>
          );
        })}
      </View>
      <View accessibilityLiveRegion="polite" style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {right ? <>{[0, 1, 2].map((k) => <Bouncy key={k} delay={k * 180}><Star size={40} /></Bouncy>)}<Txt size={20} color={C.green}>{t('greatJob')}</Txt></>
          : wrong.length ? <Txt size={18} color={C.purpleDark}>{t('goodTry')}</Txt> : null}
      </View>
    </View>
  );
}
