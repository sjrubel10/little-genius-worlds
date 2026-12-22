/**
 * The four guides, drawn as vectors and moved with Reanimated on the UI thread.
 * A Rive file can replace the drawing later: keep the `id` and `state` props.
 */
import { memo, useEffect } from 'react';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useApp } from '../stores/app';
import type { MascotId, MascotState } from '../types';

export const MASCOT_NAME: Record<MascotId, string> = { ellie: 'Ellie', leo: 'Leo', bobo: 'Bobo', mimi: 'Mimi' };

const LOOK: Record<MascotId, { fur: string; shade: string; belly: string; shirt: string }> = {
  ellie: { fur: '#9CC3E8', shade: '#7BA9D6', belly: '#D6E8F8', shirt: '#8065D9' },
  leo: { fur: '#FFCF70', shade: '#E8923C', belly: '#FFF0CC', shirt: '#4CAF8A' },
  bobo: { fur: '#C68B5E', shade: '#A06B42', belly: '#F0D3B3', shirt: '#FF8A65' },
  mimi: { fur: '#FFFFFF', shade: '#F6B7CF', belly: '#FFEAF2', shirt: '#F06C9B' },
};
const INK = '#25324B';

/** Movement per state: [vertical, turn in degrees, half-cycle in ms] */
const MOVE: Record<MascotState, [number, number, number]> = {
  idle: [0.015, 0, 1400], happy: [0.05, 2, 420], sad: [0.01, 0, 1800], talking: [0.02, 1.5, 260],
  dancing: [0.06, 8, 340], celebrating: [0.12, 4, 300], thinking: [0.01, 3, 1300], encouraging: [0.035, 3, 520],
};

function MascotView({ id, state = 'idle', size = 140 }: { id: MascotId; state?: MascotState; size?: number }) {
  const still = useApp((s) => s.reduceMotion);
  const beat = useSharedValue(0);
  useEffect(() => {
    if (still) {
      cancelAnimation(beat);
      beat.value = 0;
      return;
    }
    const t = { duration: MOVE[state][2], easing: Easing.inOut(Easing.quad) };
    beat.value = withRepeat(withSequence(withTiming(1, t), withTiming(-1, t)), -1, true);
    return () => cancelAnimation(beat);
  }, [beat, state, still]);
  const [dy, turn] = MOVE[state];
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.abs(beat.value) * dy * size }, { rotate: `${beat.value * turn}deg` }, { scaleY: 1 + beat.value * 0.01 }],
  }));

  const k = LOOK[id];
  const armsUp = state === 'celebrating' || state === 'dancing' || state === 'happy';
  return (
    <Animated.View style={[{ width: size, height: size * 1.2 }, style]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg viewBox="0 0 200 240" width="100%" height="100%">
        <Ellipse cx="100" cy="232" rx="54" ry="7" fill={INK} opacity="0.1" />
        {/* legs, arms, body */}
        <Ellipse cx="78" cy="222" rx="19" ry="13" fill={k.shade} />
        <Ellipse cx="122" cy="222" rx="19" ry="13" fill={k.shade} />
        <G transform={`rotate(${armsUp ? 140 : 24} 58 160)`}><Ellipse cx="58" cy="182" rx="12" ry="27" fill={k.fur} stroke={k.shade} strokeWidth="2" /></G>
        <G transform={`rotate(${armsUp || state === 'encouraging' ? -140 : state === 'thinking' ? -160 : -24} 142 160)`}><Ellipse cx="142" cy="182" rx="12" ry="27" fill={k.fur} stroke={k.shade} strokeWidth="2" /></G>
        <Path d="M58 168 C58 138 142 138 142 168 L146 204 C146 230 54 230 54 204 Z" fill={k.shirt} />
        <Path d="M100 172 l5 11 12 1.500 -9 8 2.500 12 -10.500 -6 -10.500 6 2.500 -12 -9 -8 12 -1.500 Z" fill="#FFE5A8" />
        <Head id={id} />
        <Face state={state} nose={id} />
      </Svg>
    </Animated.View>
  );
}
export const Mascot = memo(MascotView);

function Head({ id }: { id: MascotId }) {
  const k = LOOK[id];
  switch (id) {
    case 'ellie':
      return (
        <G>
          <Ellipse cx="34" cy="88" rx="33" ry="40" fill={k.shade} /><Ellipse cx="36" cy="90" rx="21" ry="28" fill="#F7C9D8" />
          <Ellipse cx="166" cy="88" rx="33" ry="40" fill={k.shade} /><Ellipse cx="164" cy="90" rx="21" ry="28" fill="#F7C9D8" />
          <Circle cx="100" cy="86" r="56" fill={k.fur} />
          <Path d="M92 32 q4 -16 12 -2 q8 -10 8 6" fill="none" stroke={k.shade} strokeWidth="5" strokeLinecap="round" />
        </G>
      );
    case 'leo':
      return (
        <G>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return <Circle key={i} cx={100 + Math.cos(a) * 54} cy={86 + Math.sin(a) * 54} r="21" fill={i % 2 ? '#E8923C' : '#F0A24E'} />;
          })}
          <Circle cx="62" cy="46" r="14" fill={k.fur} /><Circle cx="138" cy="46" r="14" fill={k.fur} />
          <Circle cx="62" cy="46" r="7" fill="#F2A65A" /><Circle cx="138" cy="46" r="7" fill="#F2A65A" />
          <Circle cx="100" cy="88" r="51" fill={k.fur} />
        </G>
      );
    case 'bobo':
      return (
        <G>
          <Circle cx="55" cy="42" r="21" fill={k.fur} /><Circle cx="145" cy="42" r="21" fill={k.fur} />
          <Circle cx="55" cy="42" r="11" fill={k.belly} /><Circle cx="145" cy="42" r="11" fill={k.belly} />
          <Circle cx="100" cy="86" r="56" fill={k.fur} />
          <Ellipse cx="100" cy="108" rx="28" ry="21" fill={k.belly} />
        </G>
      );
    case 'mimi':
      return (
        <G>
          <G transform="rotate(-10 76 50)"><Ellipse cx="76" cy="30" rx="14" ry="38" fill={k.fur} stroke={k.shade} strokeWidth="2.500" /><Ellipse cx="76" cy="32" rx="6" ry="26" fill={k.shade} /></G>
          <G transform="rotate(12 126 50)"><Ellipse cx="126" cy="30" rx="14" ry="38" fill={k.fur} stroke={k.shade} strokeWidth="2.500" /><Ellipse cx="126" cy="32" rx="6" ry="26" fill={k.shade} /></G>
          <Circle cx="100" cy="92" r="52" fill={k.fur} stroke={k.shade} strokeWidth="2.500" />
        </G>
      );
  }
}

function Face({ state, nose }: { state: MascotState; nose: MascotId }) {
  const joy = state === 'happy' || state === 'celebrating' || state === 'dancing';
  const sad = state === 'sad';
  const look = state === 'thinking' ? -4 : 0;
  const line = { stroke: INK, strokeWidth: 4.5, strokeLinecap: 'round' as const, fill: 'none' };
  return (
    <G>
      {joy ? (
        <G><Path d="M66 86 q10 -14 20 0" {...line} /><Path d="M114 86 q10 -14 20 0" {...line} /></G>
      ) : (
        <G>
          <Circle cx="76" cy="83" r="9.500" fill={INK} /><Circle cx="124" cy="83" r="9.500" fill={INK} />
          <Circle cx={79} cy={79 + look} r="3.500" fill="#fff" /><Circle cx={127} cy={79 + look} r="3.500" fill="#fff" />
        </G>
      )}
      {sad && <G><Path d="M62 66 l18 -7" {...line} /><Path d="M138 66 l-18 -7" {...line} /></G>}
      {state === 'thinking' && <Path d="M114 62 q10 -8 20 0" {...line} />}
      <Ellipse cx="60" cy="102" rx="9" ry="6" fill="#FF9AA8" opacity="0.6" /><Ellipse cx="140" cy="102" rx="9" ry="6" fill="#FF9AA8" opacity="0.6" />
      {nose === 'ellie' ? (
        <Path d="M100 92 C88 106 90 128 82 136 C76 142 66 136 70 130" fill="none" stroke="#7BA9D6" strokeWidth="15" strokeLinecap="round" />
      ) : (
        <Path d="M92 95 h16 q0 9 -8 10 q-8 -1 -8 -10 Z" fill={nose === 'mimi' ? '#F06C9B' : '#5A3A28'} />
      )}
      <G transform={nose === 'ellie' ? 'translate(16 -2)' : 'translate(0 0)'}>
        {sad ? <Path d="M88 122 q12 -10 24 0" {...line} />
          : joy || state === 'talking' || state === 'encouraging' ? <Path d="M84 111 h32 q-2 20 -16 20 q-14 0 -16 -20 Z" fill="#B23A48" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            : state === 'thinking' ? <Path d="M92 118 h14" {...line} />
              : <Path d="M86 112 q14 14 28 0" {...line} />}
      </G>
    </G>
  );
}
