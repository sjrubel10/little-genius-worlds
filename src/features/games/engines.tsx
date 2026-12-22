/** The games that are not multiple choice. Rules and rounds come from core/games. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { Bar, Card, Emoji, IconButton, Tap, Txt, useSize } from '../../components/ui';
import { C, R } from '../../constants/theme';
import { catchRounds, differenceRounds, memoryDeck, orderRounds, scoreOf, spellRounds, type GameId } from '../../core/games';
import { isRtl, seeded } from '../../core/text';
import { play, say } from '../../services/audio';
import { useApp } from '../../stores/app';
import type { Lang, Level } from '../../types';

export interface GameProps { level: Level; lang: Lang; seed: number; onDone(score: number): void }

/** setTimeout that is cancelled when the game closes. */
function useLater() {
  const ids = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => { const list = ids.current; return () => list.forEach(clearTimeout); }, []);
  return (work: () => void, ms: number) => { ids.current.push(setTimeout(work, ms)); };
}
const dirOf = (lang: Lang) => ({ direction: isRtl(lang) ? 'rtl' as const : 'ltr' as const });
const tile = {
  minWidth: 62, minHeight: 66, paddingHorizontal: 14, borderRadius: R.m, borderWidth: 3, borderColor: C.line, backgroundColor: C.white,
  alignItems: 'center', justifyContent: 'center',
} as const;

export function SpellGame({ id, level, lang, seed, onDone }: GameProps & { id: GameId }) {
  const { t } = useTranslation();
  const later = useLater();
  const rounds = useMemo(() => spellRounds(id, level, lang, seeded(seed)), [id, level, lang, seed]);
  const [at, setAt] = useState(0);
  const [used, setUsed] = useState<number[]>([]);
  const mistakes = useRef(0);
  const r = rounds[at]!;
  const full = used.length === r.units.length;
  useEffect(() => { void say(r.word, lang); }, [r, lang]);
  const tap = (i: number) => {
    if (full || used.includes(i)) return;
    if (r.tiles[i] !== r.units[used.length]) { mistakes.current++; play('retry'); return; }
    const next = [...used, i];
    setUsed(next);
    if (next.length < r.units.length) return play('pop');
    play('correct');
    void say(r.word, lang);
    later(() => {
      if (at + 1 === rounds.length) return onDone(scoreOf(rounds.reduce((n, x) => n + x.units.length, 0), mistakes.current));
      setAt(at + 1);
      setUsed([]);
    }, 1300);
  };
  return (
    <View style={{ gap: 18 }}>
      <Bar value={at / rounds.length} />
      <Card color={C.sky} style={{ alignItems: 'center', gap: 8 }}>
        <Emoji size={84}>{r.emoji}</Emoji>
        {r.showWord ? <Txt center size={28} color={C.soft}>{r.word}</Txt> : null}
        <IconButton icon="🔊" label={t('listen')} onPress={() => void say(r.word, lang)} />
      </Card>
      {/* When finished, the joined word is shown: letters look different once connected. */}
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', minHeight: 70 }, dirOf(lang)]}>
        {full ? <Txt center size={44} color={C.green}>{r.word}</Txt> : r.units.map((_, i) => (
          <View key={i} style={[tile, { borderStyle: 'dashed', borderColor: C.purple }]}><Txt center size={28}>{i < used.length ? r.units[i] : ' '}</Txt></View>
        ))}
      </View>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }, dirOf(lang)]}>
        {r.tiles.map((u, i) => (
          <Tap key={i} testID="answer" silent label={u} disabled={used.includes(i)} onPress={() => tap(i)} style={[tile, { backgroundColor: C.yellow }]}><Txt center size={28}>{u}</Txt></Tap>
        ))}
      </View>
    </View>
  );
}

export function OrderGame({ id, level, lang, seed, onDone }: GameProps & { id: GameId }) {
  const later = useLater();
  const rounds = useMemo(() => orderRounds(id, level, lang, seeded(seed)), [id, level, lang, seed]);
  const [at, setAt] = useState(0);
  const [count, setCount] = useState(0);
  const mistakes = useRef(0);
  const r = rounds[at]!;
  const tap = (item: string) => {
    if (item !== r.items[count]) { mistakes.current++; play('retry'); return; }
    setCount(count + 1);
    void say(item, lang);
    if (count + 1 < r.items.length) return play('pop');
    play('correct');
    later(() => {
      if (at + 1 === rounds.length) return onDone(scoreOf(rounds.length * r.items.length, mistakes.current));
      setAt(at + 1);
      setCount(0);
    }, 1000);
  };
  return (
    <View style={{ gap: 18 }}>
      <Bar value={(at + count / r.items.length) / rounds.length} />
      <Card color={C.mint} style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }, dirOf(lang)]}>
        {r.items.map((x, i) => (
          <View key={x} style={[tile, { borderStyle: 'dashed', borderColor: i < count ? C.green : C.soft }]}><Txt center size={26} color={C.green}>{i < count ? x : ' '}</Txt></View>
        ))}
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
        {r.shuffled.map((x) => (
          <Tap key={x} testID="answer" silent label={x} disabled={r.items.indexOf(x) < count} onPress={() => tap(x)} style={[tile, { minWidth: 82, minHeight: 82, backgroundColor: C.yellow }]}>
            <Txt center size={34}>{x}</Txt>
          </Tap>
        ))}
      </View>
    </View>
  );
}

export function MemoryGame({ level, lang, seed, onDone }: GameProps) {
  const { t } = useTranslation();
  const later = useLater();
  const { content } = useSize();
  const deck = useMemo(() => memoryDeck(level, lang, seeded(seed)), [level, lang, seed]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const mistakes = useRef(0);
  const pairs = deck.length / 2;
  const columns = deck.length <= 4 ? 2 : content > 600 ? 4 : deck.length === 16 ? 4 : deck.length === 8 ? 2 : 3;
  const width = Math.min(150, Math.floor((content - 32 - 10 * (columns - 1)) / columns));
  const tap = (i: number) => {
    const card = deck[i]!;
    if (open.length === 2 || open.includes(i) || found.includes(card.pair)) return;
    const now = [...open, i];
    setOpen(now);
    if (card.text) void say(card.text, lang);
    if (now.length < 2) return play('pop');
    if (deck[now[0]!]!.pair === card.pair) {
      play('correct');
      const all = [...found, card.pair];
      setFound(all);
      setOpen([]);
      // Looking at new cards is part of the game, so only a third of the misses count.
      if (all.length === pairs) later(() => onDone(scoreOf(pairs, Math.floor(mistakes.current / 3))), 1000);
    } else {
      mistakes.current++;
      later(() => setOpen([]), 1000);
    }
  };
  return (
    <View style={{ gap: 18 }}>
      <Bar value={found.length / pairs} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        {deck.map((c, i) => {
          const done = found.includes(c.pair);
          const up = done || open.includes(i);
          return (
            <Tap key={c.key} testID="answer" silent label={up ? c.text ?? c.emoji! : `${t('g_memory-match')} ${i + 1}`} onPress={() => tap(i)}
              style={{ width, height: 104, borderRadius: R.m, borderWidth: 3, borderColor: done ? C.green : C.purple, backgroundColor: up ? C.white : C.purple, alignItems: 'center', justifyContent: 'center', padding: 4 }}>
              {!up ? <Emoji size={34}>⭐</Emoji> : c.emoji ? <Emoji size={44}>{c.emoji}</Emoji> : <Txt center size={18} lines={2}>{c.text}</Txt>}
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

export function DifferenceGame({ level, seed, onDone }: GameProps) {
  const later = useLater();
  const { content } = useSize();
  const rounds = useMemo(() => differenceRounds(level, seeded(seed)), [level, seed]);
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const mistakes = useRef(0);
  const r = rounds[at]!;
  const cell = Math.min(92, Math.floor((content - 32 - 36 - 6 * (r.columns - 1)) / r.columns));
  const tap = (i: number) => {
    if (found.includes(i)) return;
    if (!r.changed.includes(i)) { mistakes.current++; play('retry'); return; }
    const all = [...found, i];
    setFound(all);
    if (all.length < r.changed.length) return play('pop');
    play('correct');
    later(() => {
      if (at + 1 === rounds.length) return onDone(scoreOf(rounds.length * r.changed.length, mistakes.current));
      setAt(at + 1);
      setFound([]);
    }, 1000);
  };
  const box = { width: cell, height: 58, alignItems: 'center', justifyContent: 'center' } as const;
  const grid = (items: string[], live: boolean) => (
    <Card color={live ? C.mint : C.sky}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: cell * r.columns + 6 * (r.columns - 1), alignSelf: 'center' }}>
        {items.map((e, i) => (live ? (
          <Tap key={i} testID="answer" silent label={`${i + 1} ${e}`} onPress={() => tap(i)}
            style={[box, { borderRadius: 16, borderWidth: 3, borderColor: found.includes(i) ? C.green : 'transparent', backgroundColor: found.includes(i) ? C.white : 'transparent' }]}>
            <Emoji size={34}>{e}</Emoji>
          </Tap>
        ) : <View key={i} style={box}><Emoji size={34}>{e}</Emoji></View>))}
      </View>
    </Card>
  );
  return (
    <View style={{ gap: 14 }}>
      <Bar value={(at + found.length / r.changed.length) / rounds.length} />
      <Txt center size={20}>{`🔍 ${'✅'.repeat(found.length)}${'⬜'.repeat(r.changed.length - found.length)}`}</Txt>
      {grid(r.top, false)}
      {grid(r.bottom, true)}
    </View>
  );
}

const AREA = 420;
const BALLOON = 92;
export function CatchGame({ level, lang, seed, onDone }: GameProps) {
  const { t } = useTranslation();
  const later = useLater();
  const { content } = useSize();
  const still = useApp((s) => s.reduceMotion);
  const rounds = useMemo(() => catchRounds(level, lang, seeded(seed)), [level, lang, seed]);
  const [at, setAt] = useState(0);
  const [popped, setPopped] = useState(false);
  const mistakes = useRef(0);
  const r = rounds[at]!;
  useEffect(() => { void say(r.target, lang); }, [r, lang]);
  const tap = (letter: string) => {
    if (popped) return;
    if (letter !== r.target) { mistakes.current++; play('retry'); return; }
    play('correct');
    setPopped(true);
    later(() => {
      if (at + 1 === rounds.length) return onDone(scoreOf(rounds.length, mistakes.current));
      setAt(at + 1);
      setPopped(false);
    }, 700);
  };
  const width = content - 32;
  const lanes = Math.max(3, Math.floor(width / 84));
  return (
    <View style={{ gap: 14 }}>
      <Bar value={at / rounds.length} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <Txt center size={52} color={C.purpleDark}>{r.target}</Txt>
        <IconButton icon="🔊" label={t('listen')} onPress={() => void say(r.target, lang)} />
      </View>
      <View style={{ height: AREA, borderRadius: 30, overflow: 'hidden', backgroundColor: '#CDE9FF', direction: 'ltr' }}>
        {r.balloons.map((b, i) => (
          <Balloon key={`${at}-${b}`} letter={b} left={(i % lanes) * (width / lanes) + (width / lanes - 76) / 2} order={i} row={Math.floor(i / lanes)}
            still={still} hidden={popped && b === r.target} lap={12500 - level * 1200} onPress={() => tap(b)} />
        ))}
      </View>
    </View>
  );
}

const TINTS = ['#FF8A80', '#FFD166', '#7BD389', '#7CC4FA', '#C3A6FF', '#FFA8CF'];
function Balloon({ letter, left, order, row, lap, still, hidden, onPress }: {
  letter: string; left: number; order: number; row: number; lap: number; still: boolean; hidden: boolean; onPress(): void;
}) {
  const y = useSharedValue(still ? 30 + row * 125 : AREA);
  useEffect(() => {
    if (still) return;
    // Balloons come round again for ever, so nothing is lost by being slow.
    const wait = row * (lap / 3) + (order % 3) * 450;
    y.value = withDelay(wait, withRepeat(withTiming(-BALLOON - 10, { duration: lap, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(y);
  }, [still, order, row, lap, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (hidden) return null;
  return (
    <Animated.View style={[{ position: 'absolute', left, top: 0 }, style]}>
      <Tap testID="answer" silent label={letter} onPress={onPress}
        style={{ width: 76, height: BALLOON, borderRadius: 40, backgroundColor: TINTS[order % 6], alignItems: 'center', justifyContent: 'center', borderBottomWidth: 6, borderColor: 'rgba(37,50,75,0.18)' }}>
        <Txt center size={34}>{letter}</Txt>
      </Tap>
    </Animated.View>
  );
}
