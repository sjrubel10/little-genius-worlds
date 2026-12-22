import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const COLORS = ['#8065D9', '#FFC83D', '#FF8A65', '#4CC38A', '#42A5F5', '#F48FB1'];

/** Lottie's web player loads code from a CDN, so the web preview uses this small local version. */
export const Confetti = () => <>{Array.from({ length: 24 }, (_, i) => <Piece key={i} i={i} />)}</>;

function Piece({ i }: { i: number }) {
  const { width, height } = useWindowDimensions();
  const v = useSharedValue(0);
  useEffect(() => { v.value = withDelay((i % 6) * 70, withTiming(1, { duration: 1700 + (i % 5) * 120, easing: Easing.in(Easing.quad) })); }, [v, i]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - v.value * 0.8, transform: [{ translateY: v.value * height }, { rotate: `${v.value * (i % 2 ? 500 : -500)}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', top: -20, left: ((i * 61) % 100) * 0.01 * width, width: 14, height: 9, borderRadius: 2, backgroundColor: COLORS[i % 6] }, style]} />;
}
