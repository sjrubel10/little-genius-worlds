/** Board + tools (undo, redo, eraser, clear, colors, brush size) shared by writing and drawing. */
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C, R } from '../../constants/theme';
import { colors } from '../../content';
import { toSvgPath, type Guide } from '../../core/tracing';
import type { Stroke } from '../../database/repositories';
import { useApp } from '../../stores/app';
import { IconButton, Tap, useSize } from '../ui';
import { Board } from './Board';

export function useStrokes() {
  const [state, set] = useState<{ done: Stroke[]; undone: Stroke[] }>({ done: [], undone: [] });
  const add = useCallback((s: Stroke) => set((h) => ({ done: [...h.done, s], undone: [] })), []);
  const reset = useCallback(() => set({ done: [], undone: [] }), []);
  return {
    strokes: state.done, canUndo: state.done.length > 0, canRedo: state.undone.length > 0, add, reset,
    undo: () => set((h) => (h.done.length ? { done: h.done.slice(0, -1), undone: [...h.undone, h.done.at(-1)!] } : h)),
    redo: () => set((h) => (h.undone.length ? { done: [...h.done, h.undone.at(-1)!], undone: h.undone.slice(0, -1) } : h)),
  };
}
export type StrokeHistory = ReturnType<typeof useStrokes>;

export function Workspace({ history, guide, outline, ratio = 1, palette, pen = 6, label, behind, maxSize = 520 }: {
  history: StrokeHistory; guide?: Guide | null; outline?: string[]; ratio?: number; palette?: boolean; pen?: number; label: string;
  behind?: ReactNode; maxSize?: number;
}) {
  const { t } = useTranslation();
  const lang = useApp((s) => s.uiLang);
  const { content, height } = useSize();
  const [color, setColor] = useState<string>(palette ? '#EF5350' : C.ink);
  const [brush, setBrush] = useState(pen);
  const [erase, setErase] = useState(false);
  // Keep the whole board on screen: scrolling and drawing must not compete.
  const size = Math.floor(Math.min(content - 32, maxSize, Math.max(220, (height * 0.56) / ratio)));
  return (
    <View style={{ gap: 12 }}>
      <View style={{ alignSelf: 'center', width: size, height: size * ratio, backgroundColor: C.white, borderRadius: 26, borderWidth: 3, borderColor: C.lilac, boxSizing: 'content-box' }}>
        {behind ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', padding: 12 }}>{behind}</View> : null}
        <Board size={size} ratio={ratio} strokes={history.strokes} onStroke={history.add} color={color} width={erase ? brush * 2 + 4 : brush} erase={erase} guide={guide} outline={outline} label={label} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
        <IconButton size={50} icon="↩️" label={t('undo')} onPress={history.undo} disabled={!history.canUndo} />
        <IconButton size={50} icon="↪️" label={t('redo')} onPress={history.redo} disabled={!history.canRedo} />
        <IconButton size={50} icon="🧽" label={t('eraser')} onPress={() => setErase((e) => !e)} selected={erase} />
        <IconButton size={50} icon="🗑️" label={t('clear')} onPress={history.reset} disabled={!history.canUndo} />
        {palette && [3, 7, 13].map((w) => (
          <Tap key={w} label={`${w}`} role="radio" selected={brush === w} onPress={() => setBrush(w)}
            style={{ width: 50, height: 50, borderRadius: R.m, borderWidth: 2, borderColor: brush === w ? C.purple : C.line, backgroundColor: brush === w ? C.yellow : C.white, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: w * 2 + 2, height: w * 2 + 2, borderRadius: 20, backgroundColor: C.ink }} />
          </Tap>
        ))}
      </View>
      {palette && (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
          {colors.map((c) => (
            <Tap key={c.id} role="radio" selected={color === c.hex && !erase} label={c.name[lang]} onPress={() => { setColor(c.hex); setErase(false); }}
              style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.hex, borderWidth: 4, borderColor: color === c.hex && !erase ? C.purple : C.line }}>
              {null}
            </Tap>
          ))}
        </View>
      )}
    </View>
  );
}

/** Lightweight preview of saved art (no Skia surface per picture). */
export const ArtPreview = ({ strokes, outline, size, ratio = 1 }: { strokes: Stroke[]; outline?: string[]; size: number; ratio?: number }) => (
  <Svg width={size} height={size * ratio} viewBox={`0 0 100 ${100 * ratio}`}>
    {strokes.map((s, i) => <Path key={i} d={toSvgPath(s.points)} stroke={s.erase ? '#FFFFFF' : s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
    {outline?.map((d, i) => <Path key={`o${i}`} d={d} stroke={C.ink} strokeWidth={1.6} fill="none" />)}
  </Svg>
);
