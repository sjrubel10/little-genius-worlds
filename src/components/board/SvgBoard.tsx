/** Drawing surface. Points are stored in a 100-wide box, so art looks the same on every screen. */
/* eslint-disable react-hooks/refs -- gesture callbacks run on touch, never while rendering */
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, G, Mask, Path, Rect } from 'react-native-svg';
import { C } from '../../constants/theme';
import { lineLength, pointAlong, strokeStarts, toSvgPath, type Guide } from '../../core/tracing';
import type { Stroke } from '../../database/repositories';
import type { Point } from '../../types';
import { Txt } from '../ui';

export interface BoardProps {
  /** Rendered width in pixels; the height follows from `ratio`. */
  size: number;
  ratio?: number;
  strokes: Stroke[];
  onStroke(s: Stroke): void;
  color: string;
  width: number;
  erase?: boolean;
  guide?: Guide | null;
  /** Outline drawn above the paint (coloring pages). */
  outline?: string[];
  label: string;
}

type Ink = Stroke & { d: string };
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/**
 * The paint, with the eraser applied in order: each eraser stroke hides only what was drawn before it,
 * through a mask, so the guide and outline under or over the paint are never rubbed out.
 */
function paint(strokes: Ink[], h: number, id: string): ReactNode {
  let below: ReactNode[] = [];
  let i = 0;
  let masks = 0;
  while (i < strokes.length) {
    const s = strokes[i]!;
    if (!s.erase) {
      below.push(<Path key={`p${i}`} d={s.d} stroke={s.color} strokeWidth={s.width} {...line} />);
      i++;
      continue;
    }
    const rub: Ink[] = [];
    while (strokes[i]?.erase) rub.push(strokes[i++]!);
    const m = `${id}m${masks++}`;
    below = [
      <Defs key={`d${m}`}>
        <Mask id={m} maskUnits="userSpaceOnUse" x={0} y={0} width={100} height={h}>
          <Rect x={0} y={0} width={100} height={h} fill="#fff" />
          {rub.map((r, k) => <Path key={k} d={r.d} stroke="#000" strokeWidth={r.width} {...line} />)}
        </Mask>
      </Defs>,
      <G key={`g${m}`} mask={`url(#${m})`}>{below}</G>,
    ];
  }
  return below;
}

export default function SvgBoard({ size, ratio = 1, strokes, onStroke, color, width, erase, guide, outline, label }: BoardProps) {
  const [live, setLive] = useState<Point[]>([]);
  const points = useRef<Point[]>([]);
  const k = size / 100;
  const h = 100 * ratio;
  // Mask ids must be plain words inside url(#...).
  const id = 'b' + useId().replace(/[^a-zA-Z0-9]/g, '');

  const gesture = useMemo(() => {
    const at = (x: number, y: number): Point => [
      Math.round(Math.max(0, Math.min(100, x / k)) * 10) / 10, Math.round(Math.max(0, Math.min(100 * ratio, y / k)) * 10) / 10,
    ];
    return Gesture.Pan().runOnJS(true).minDistance(0).maxPointers(1)
      .onBegin((e) => { points.current = [at(e.x, e.y)]; setLive(points.current); })
      .onUpdate((e) => {
        const p = at(e.x, e.y);
        const last = points.current.at(-1);
        // Skipping tiny moves keeps long strokes light on slow phones.
        if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.7) return;
        points.current = [...points.current, p];
        setLive(points.current);
      })
      .onFinalize(() => {
        if (points.current.length) onStroke({ color, width, ...(erase ? { erase: true } : {}), points: points.current });
        points.current = [];
        setLive([]);
      });
  }, [k, ratio, color, width, erase, onStroke]);

  const done = useMemo(() => strokes.map((s) => ({ ...s, d: toSvgPath(s.points) })), [strokes]);
  // Saved paint is built once per change, not on every finger move.
  const saved = useMemo(() => paint(done, h, id), [done, h, id]);
  const liveD = live.length ? toSvgPath(live) : '';
  const shown = erase && liveD ? paint([...done, { color, width, erase: true, points: live, d: liveD }], h, id) : saved;

  const starts = useMemo(() => (guide?.ordered ? strokeStarts(guide.strokes) : []), [guide]);
  const guideLines = useMemo(() => guide?.strokes.map((s) => toSvgPath(s)) ?? [], [guide]);

  return (
    <GestureDetector gesture={gesture}>
      <View accessible accessibilityLabel={label} testID="board" style={[styles.board, { width: size, height: size * ratio }]}>
        <Svg width={size} height={size * ratio} viewBox={`0 0 100 ${h}`} pointerEvents="none">
          {guideLines.map((d, i) => <Path key={`w${i}`} d={d} stroke="#E8E2FA" strokeWidth={13} {...line} />)}
          {guideLines.map((d, i) => <Path key={`d${i}`} d={d} stroke={C.purple} strokeWidth={1.6} strokeDasharray={[0.1, 4.5]} {...line} />)}
          <G>{shown}</G>
          {liveD && !erase ? <Path d={liveD} stroke={color} strokeWidth={width} {...line} /> : null}
          {outline?.map((d, i) => <Path key={`o${i}`} d={d} stroke={C.ink} strokeWidth={1.6} {...line} />)}
          {starts.map(({ at: p }, i) => <Circle key={`c${i}`} cx={p[0]} cy={p[1]} r={4.6} fill={i === 0 ? C.green : '#A08BE8'} />)}
          {guide?.ordered && guide.strokes.map((s, i) => <Path key={`a${i}`} d={arrow(s, starts[i]?.skip ?? 0)} stroke={C.purpleDark} strokeWidth={1.8} {...line} />)}
        </Svg>
        {starts.map(({ at: p }, i) => (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', left: (p[0] - 5) * k, top: (p[1] - 5) * k, width: 10 * k, height: 10 * k, alignItems: 'center', justifyContent: 'center' }}>
            <Txt size={13} color={C.white} center>{i + 1}</Txt>
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}

/** Small arrow head a little way along the stroke, showing which way to go. */
function arrow(s: Point[], skip: number) {
  const tipAt = Math.min(lineLength(s), 16 + skip);
  if (tipAt < 8 + skip) return '';
  const tip = pointAlong(s, tipAt);
  const before = pointAlong(s, tipAt - 3);
  const len = Math.hypot(tip[0] - before[0], tip[1] - before[1]) || 1;
  const [ux, uy] = [(tip[0] - before[0]) / len, (tip[1] - before[1]) / len];
  const wing = (turn: number): Point => [tip[0] - 4 * (ux * Math.cos(turn) - uy * Math.sin(turn)), tip[1] - 4 * (ux * Math.sin(turn) + uy * Math.cos(turn))];
  return toSvgPath([wing(0.6), tip, wing(-0.6)]);
}

const styles = StyleSheet.create({
  board: { alignSelf: 'center', backgroundColor: 'transparent', borderRadius: 26, overflow: 'hidden', borderWidth: 0 },
});
