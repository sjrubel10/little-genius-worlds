/** Hand-drawn pictures and icons. Vectors look the same on every device, unlike emoji. */
import { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C, V } from '../constants/theme';

const INK = '#2B2750';
const round = { strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Every place in the world has a small face, so it feels alive. */
const Smile = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <G transform={`translate(${x} ${y}) scale(${k})`}>
    <Circle cx="-10" cy="0" r="3.600" fill={INK} /><Circle cx="10" cy="0" r="3.600" fill={INK} />
    <Circle cx="-8.800" cy="-1.300" r="1.200" fill="#fff" /><Circle cx="11.200" cy="-1.300" r="1.200" fill="#fff" />
    <Path d="M-5 5 Q0 11 5 5" stroke={INK} strokeWidth="2.600" fill="none" {...round} />
    <Ellipse cx="-17" cy="5" rx="4" ry="2.600" fill="#FF8FA3" opacity="0.75" /><Ellipse cx="17" cy="5" rx="4" ry="2.600" fill="#FF8FA3" opacity="0.75" />
  </G>
);
export const starPath = (cx: number, cy: number, r: number) =>
  `${Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.5 : r;
    return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * d).toFixed(1)} ${(cy + Math.sin(a) * d).toFixed(1)}`;
  }).join(' ')} Z`;

export type PlaceId = 'languageSchool' | 'numbers' | 'math' | 'writing' | 'poems' | 'stories' | 'games' | 'drawing';

const block = (x: number, y: number, top: string, front: string, digit: string) => (
  <G>
    <Rect x={x} y={y + 4} width="42" height="42" rx="9" fill={front} /><Rect x={x} y={y} width="42" height="40" rx="9" fill={top} />
    <Rect x={x + 5} y={y + 4} width="32" height="5" rx="2.500" fill="#fff" opacity="0.35" />
    <Path d={digit} transform={`translate(${x + 21} ${y + 22})`} stroke="#fff" strokeWidth="5" fill="none" {...round} />
  </G>
);
const PLACES: Record<PlaceId, ReactNode> = {
  languageSchool: (
    <G>
      <Path d="M60 6 V28" stroke="#8A6A4F" strokeWidth="3.500" {...round} /><Path d="M61 7 L82 12 L61 19 Z" fill="#FF6B57" />
      <Rect x="12" y="56" width="96" height="50" rx="7" fill="#FFD98A" /><Path d="M6 58 L22 40 H98 L114 58 Z" fill="#F2603F" />
      <Rect x="35" y="46" width="50" height="60" rx="6" fill="#FFF0CC" /><Path d="M28 50 L60 22 L92 50 Z" fill="#D94A2E" /><Path d="M36 50 L60 29 L84 50 Z" fill="#F2603F" />
      <Circle cx="60" cy="43" r="6.500" fill="#fff" /><Path d="M60 39.500 V43 H63" stroke={INK} strokeWidth="1.800" fill="none" {...round} />
      <Path d="M51 106 V88 a9 9 0 0 1 18 0 V106 Z" fill="#2487DB" /><Circle cx="65" cy="97" r="1.800" fill="#FFD95A" />
      <Rect x="17" y="68" width="13" height="15" rx="4" fill="#8FD8FF" /><Rect x="90" y="68" width="13" height="15" rx="4" fill="#8FD8FF" />
      <Path d="M23.500 68 V83 M96.500 68 V83" stroke="#fff" strokeWidth="2" />
      <Smile x={60} y={62} k={0.85} />
      <Ellipse cx="16" cy="104" rx="13" ry="8" fill="#5FC27A" /><Ellipse cx="106" cy="104" rx="12" ry="7" fill="#5FC27A" />
    </G>
  ),
  numbers: (
    <G>
      {block(39, 14, '#FF7A66', '#D94A2E', 'M-5 -5 L1 -10 V9')}
      {block(14, 60, '#42B0F5', '#1B74BE', 'M-7 -5 a7 7 0 1 1 12 5 L-7 9 H7')}
      {block(64, 60, '#48C78E', '#178A56', 'M-6 -9 H6 L-1 -2 a6 6 0 1 1 -6 8')}
      <Path d={starPath(100, 32, 11)} fill="#FFD23F" /><Path d={starPath(20, 40, 7)} fill="#FFD23F" />
    </G>
  ),
  math: (
    <G>
      <Rect x="12" y="14" width="96" height="94" rx="14" fill="#A9693A" /><Rect x="21" y="23" width="78" height="74" rx="8" fill="#FFF3D6" />
      {[36, 57, 78].map((y) => <Path key={y} d={`M21 ${y} H99`} stroke="#C9A27A" strokeWidth="3" />)}
      {[30, 44, 86].map((x) => <Circle key={x} cx={x} cy="36" r="7.500" fill="#FF6B57" />)}
      {[30, 76, 90].map((x) => <Circle key={x} cx={x} cy="57" r="7.500" fill="#FFC21F" />)}
      {[30, 44, 58, 90].map((x) => <Circle key={x} cx={x} cy="78" r="7.500" fill="#2FA8F0" />)}
      <Circle cx="92" cy="96" r="19" fill="#0E8F6A" /><Circle cx="92" cy="93" r="19" fill="#2DBE8D" /><Path d="M92 83 V103 M82 93 H102" stroke="#fff" strokeWidth="6" {...round} />
      <Circle cx="27" cy="33" r="2" fill="#fff" opacity="0.7" /><Circle cx="27" cy="75" r="2" fill="#fff" opacity="0.7" />
    </G>
  ),
  writing: (
    <G>
      <Rect x="16" y="22" width="76" height="88" rx="10" fill="#DCD3F5" /><Rect x="14" y="18" width="76" height="88" rx="10" fill="#fff" />
      <Path d="M26 38 H78 M26 88 H60" stroke="#CFE4FA" strokeWidth="4" {...round} />
      <Path d="M26 66 q8 -18 14 0 t14 0 t12 -4" stroke="#8065D9" strokeWidth="5" fill="none" {...round} />
      <G transform="rotate(38 82 60)">
        <Rect x="72" y="14" width="22" height="62" fill="#FFC21F" /><Rect x="72" y="14" width="8" height="62" fill="#FFD95A" /><Rect x="87" y="14" width="7" height="62" fill="#EDA400" />
        <Path d="M72 76 H94 L83 98 Z" fill="#FFE3BF" /><Path d="M79 90 H87 L83 98 Z" fill={INK} />
        <Rect x="71" y="8" width="24" height="9" fill="#B9C3D6" /><Path d="M72 8 a11 9 0 0 1 22 0 Z" fill="#FF7FA8" />
        <Smile x={83} y={44} k={0.62} />
      </G>
    </G>
  ),
  poems: (
    <G>
      <Path d="M42 88 V30 L96 18 V76" stroke="#C93476" strokeWidth="9" fill="none" {...round} /><Path d="M42 34 L96 22 V36 L42 48 Z" fill="#C93476" />
      <Ellipse cx="30" cy="91" rx="20" ry="16" fill="#C93476" /><Ellipse cx="30" cy="88" rx="20" ry="16" fill="#FF6FA5" />
      <Ellipse cx="84" cy="79" rx="20" ry="16" fill="#C93476" /><Ellipse cx="84" cy="76" rx="20" ry="16" fill="#FF6FA5" />
      <Smile x={30} y={86} k={0.8} /><Smile x={84} y={74} k={0.8} />
      <Path d={starPath(18, 32, 9)} fill="#FFD23F" /><Path d={starPath(108, 104, 7)} fill="#FFD23F" /><Circle cx="62" cy="106" r="4" fill="#5CC8FF" />
    </G>
  ),
  stories: (
    <G>
      <Path d={starPath(60, 24, 15)} fill="#FFD23F" /><Path d={starPath(92, 32, 7)} fill="#FF8FB8" /><Path d="M26 20 a13 13 0 1 0 12 19 a11 11 0 0 1 -12 -19 Z" fill="#FFE27A" />
      <Path d="M8 54 H112 V104 Q86 96 60 108 Q34 96 8 104 Z" fill="#5B41B5" />
      <Path d="M14 50 Q38 42 60 54 V100 Q38 90 14 97 Z" fill="#fff" /><Path d="M106 50 Q82 42 60 54 V100 Q82 90 106 97 Z" fill="#EFE8FF" />
      <Path d="M60 54 V100" stroke="#CFC2F2" strokeWidth="2.500" />
      <Smile x={37} y={70} k={0.85} />
      <Path d="M72 66 Q84 60 97 63 M72 76 Q84 70 97 73 M72 86 Q80 81 90 82" stroke="#B9A6EE" strokeWidth="4" fill="none" {...round} />
    </G>
  ),
  games: (
    <G>
      <Path d="M36 40 H84 C108 40 114 70 112 88 C110 104 94 102 86 88 H34 C26 102 10 104 8 88 C6 70 12 40 36 40 Z" fill="#1B74BE" />
      <Path d="M36 35 H84 C108 35 114 65 112 83 C110 99 94 97 86 83 H34 C26 97 10 99 8 83 C6 65 12 35 36 35 Z" fill="#42B0F5" />
      <Path d="M32 47 V67 M22 57 H42" stroke="#fff" strokeWidth="8" {...round} />
      <Circle cx="89" cy="48" r="5.500" fill="#FFC21F" /><Circle cx="89" cy="67" r="5.500" fill="#48C78E" /><Circle cx="79" cy="57.500" r="5.500" fill="#FF6B57" /><Circle cx="99" cy="57.500" r="5.500" fill="#FF8FD0" />
      <Smile x={60} y={62} k={0.75} />
      <Path d="M60 35 C60 22 74 26 72 14" stroke="#1B74BE" strokeWidth="4" fill="none" {...round} /><Path d={starPath(72, 12, 9)} fill="#FFD23F" />
    </G>
  ),
  drawing: (
    <G>
      <Path d="M56 20 C88 18 110 40 108 64 C106 80 92 80 84 76 C74 72 68 80 74 90 C80 102 66 106 54 105 C26 104 8 84 10 60 C12 36 32 22 56 20 Z" fill="#B87333" />
      <Path d="M56 15 C88 13 110 35 108 59 C106 75 92 75 84 71 C74 67 68 75 74 85 C80 97 66 101 54 100 C26 99 8 79 10 55 C12 31 32 17 56 15 Z" fill="#F3BC7C" />
      <Circle cx="35" cy="38" r="9" fill="#FF6B57" /><Circle cx="59" cy="29" r="9" fill="#FFC21F" /><Circle cx="83" cy="39" r="9" fill="#48C78E" /><Circle cx="93" cy="58" r="7.500" fill="#2FA8F0" /><Circle cx="25" cy="60" r="8" fill="#9B7BF0" />
      <Smile x={50} y={62} k={0.95} />
      <G transform="rotate(35 88 88)"><Rect x="84" y="56" width="9" height="46" rx="4" fill="#5B41B5" /><Rect x="83" y="50" width="11" height="10" fill="#C5CDDC" /><Path d="M83 50 Q81 38 88 30 Q96 38 94 50 Z" fill="#FF6FA5" /></G>
    </G>
  ),
};
export const PlaceArt = memo(function PlaceArt({ id, size = 110 }: { id: PlaceId; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 120 120">{PLACES[id]}</Svg>;
});

export const Star = ({ size = 28, empty }: { size?: number; empty?: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 40 40">
    <Path d={starPath(20, 21, 16)} fill={empty ? '#E4DDF2' : V.gold} stroke={empty ? '#CFC5E4' : '#F09A00'} strokeWidth="3.500" strokeLinejoin="round" />
    {empty ? null : <Path d="M13 17 L18 15.500" stroke="#fff" strokeWidth="2.800" opacity="0.85" {...round} />}
  </Svg>
);

// eslint-disable-next-line react/display-name -- a drawing function, not a component
const line = (d: string, width = 4) => (color: string) => <Path d={d} stroke={color} strokeWidth={width} fill="none" {...round} />;
const ICONS: Record<string, (color: string) => ReactNode> = {
  '⬅️': line('M28 9 L15 20 L28 31', 5.5),
  '➡️': line('M12 9 L25 20 L12 31', 5.5),
  '◀️': (c) => <Path d="M27 8 L10 20 L27 32 Z" fill={c} stroke={c} strokeWidth="4" strokeLinejoin="round" />,
  '▶️': (c) => <Path d="M13 8 L30 20 L13 32 Z" fill={c} stroke={c} strokeWidth="4" strokeLinejoin="round" />,
  '⏸️': line('M14 10 V30 M26 10 V30', 6.5),
  '🔊': (c) => <G><Path d="M6 15 H12 L20 8 V32 L12 25 H6 Z" fill={c} stroke={c} strokeWidth="3" strokeLinejoin="round" /><Path d="M26 14 Q30 20 26 26 M31 9 Q38 20 31 31" stroke={c} strokeWidth="3.500" fill="none" {...round} /></G>,
  '➕': line('M20 7 V33 M7 20 H33', 8),
  '➖': line('M7 20 H33', 8),
  '✖️': line('M10 10 L30 30 M30 10 L10 30', 8),
  '➗': (c) => <G><Path d="M7 20 H33" stroke={c} strokeWidth="7" {...round} /><Circle cx="20" cy="8" r="4.500" fill={c} /><Circle cx="20" cy="32" r="4.500" fill={c} /></G>,
  '🔁': line('M31 14 A13 13 0 1 0 33 22 M32 6 V15 H23'),
  '✅': line('M8 21 L17 30 L33 11', 6),
  '✓': line('M8 21 L17 30 L33 11', 6),
  '↩️': line('M15 8 L7 15 L15 22 M8 15 H23 A8.500 8.500 0 0 1 23 32 H14'),
  '↪️': line('M25 8 L33 15 L25 22 M32 15 H17 A8.500 8.500 0 0 0 17 32 H26'),
  '🗑️': line('M8 11 H32 M16 11 V7 H24 V11 M11 12 L13 33 H27 L29 12 M17 18 V27 M23 18 V27', 3.2),
  '🧽': (c) => <G><Path d="M7 24 L21 9 L33 20 L20 33 H13 Z" fill="#FF9DB8" stroke={c} strokeWidth="3" strokeLinejoin="round" /><Path d="M14 16.500 L26 27.500" stroke={c} strokeWidth="3" /></G>,
  '🔒': (c) => <G><Path d="M13 18 V13 a7 7 0 0 1 14 0 V18" stroke={c} strokeWidth="3.500" fill="none" /><Rect x="8" y="17" width="24" height="17" rx="5" fill={c} /><Circle cx="20" cy="25" r="2.600" fill="#fff" /></G>,
  '✍️': (c) => <G><Path d="M9 31 L11 23 L26 8 L32 14 L17 29 Z" fill="#FFC21F" stroke={c} strokeWidth="3" strokeLinejoin="round" /><Path d="M23 11 L29 17" stroke={c} strokeWidth="3" /></G>,
};
export const hasIcon = (name: string) => name in ICONS;
export const Icon = ({ name, size = 24, color = C.ink }: { name: string; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 40 40">{ICONS[name]?.(color)}</Svg>
);
