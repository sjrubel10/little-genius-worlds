/** Sky, clouds and hills behind the children's screens. The parents' area stays plain. */
import { createContext, memo, useContext, useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useApp } from '../stores/app';

interface Theme { top: string; bottom: string; back: string; front: string }
const MEADOW: Theme = { top: '#7CCBFF', bottom: '#E9F8FF', back: '#A5E08F', front: '#79CC74' };
/** By the first part of the address. */
const THEMES: Record<string, Theme> = {
  home: MEADOW,
  languages: { top: '#86CEFF', bottom: '#EEF8FF', back: '#FFD98A', front: '#FFC45C' },
  alphabet: { top: '#86CEFF', bottom: '#EEF8FF', back: '#FFD98A', front: '#FFC45C' },
  numbers: { top: '#FFC857', bottom: '#FFF6DC', back: '#FFAE8A', front: '#FF9470' },
  math: { top: '#7FE0C0', bottom: '#EAFBF4', back: '#8FCBF5', front: '#68B5EC' },
  writing: { top: '#FFB199', bottom: '#FFF1EB', back: '#C9B7F7', front: '#AE97EE' },
  poems: { top: '#FFA9CB', bottom: '#FFF0F6', back: '#FFD27A', front: '#FFBE4D' },
  stories: { top: '#A997F2', bottom: '#F1ECFF', back: '#8E7BE0', front: '#7561CC' },
  games: { top: '#6FC3FF', bottom: '#E6F6FF', back: '#C6A9F7', front: '#A98AF0' },
  drawing: { top: '#FFD071', bottom: '#FFF8E5', back: '#8EDBB6', front: '#66C898' },
  rewards: { top: '#FFCF5C', bottom: '#FFF7DE', back: '#FFA7C4', front: '#FF8BB1' },
};
/** Empty for the parents' area. Set once, in the root layout. */
export const SceneName = createContext('home');
export const useCalm = () => useContext(SceneName) === '';

function Cloud({ top, left, size, drift }: { top: number; left: `${number}%`; size: number; drift: number }) {
  const still = useApp((s) => s.reduceMotion);
  const x = useSharedValue(0);
  useEffect(() => {
    if (still) { cancelAnimation(x); x.value = 0; return; }
    x.value = withRepeat(withTiming(drift, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(x);
  }, [x, drift, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top, left }, style]}>
      <Svg width={size} height={size * 0.5} viewBox="0 0 100 50"><G fill="#fff" opacity="0.85"><Ellipse cx="50" cy="36" rx="46" ry="13" /><Circle cx="36" cy="25" r="16" /><Circle cx="60" cy="20" r="19" /></G></Svg>
    </Animated.View>
  );
}

export const Backdrop = memo(function Backdrop({ name }: { name: string }) {
  const t = THEMES[name] ?? MEADOW;
  // Ids are shared by the whole page on the web, where earlier screens stay mounted.
  const id = `sky${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden', direction: 'ltr' }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.top} /><Stop offset="0.75" stopColor={t.bottom} /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Cloud top={64} left="4%" size={110} drift={26} />
      <Cloud top={150} left="68%" size={90} drift={-22} />
      <Cloud top={330} left="12%" size={76} drift={18} />
      <Svg width="100%" height={150} viewBox="0 0 400 150" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0 }}>
        <Path d="M0 70 Q80 10 180 62 T400 40 V150 H0 Z" fill={t.back} /><Path d="M0 110 Q110 56 230 100 T400 92 V150 H0 Z" fill={t.front} />
      </Svg>
    </View>
  );
});
