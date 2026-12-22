import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { PlaceArt, Star, type PlaceId } from '../../src/components/Art';
import { Mascot, MASCOT_NAME } from '../../src/components/Mascot';
import { Bouncy, Card, Emoji, IconButton, Screen, Tap, Txt, useSize } from '../../src/components/ui';
import { C, LANG_INFO, V } from '../../src/constants/theme';
import { DAILY_GOAL } from '../../src/core/rules';
import { toDigits } from '../../src/core/text';
import { play, say } from '../../src/services/audio';
import { useApp } from '../../src/stores/app';

const PLACES: { key: PlaceId; color: string; href: Href; from: number }[] = [
  { key: 'languageSchool', color: V.coral, href: '/languages', from: 1 },
  { key: 'games', color: V.blue, href: '/games', from: 1 },
  { key: 'numbers', color: V.green, href: '/numbers', from: 1 },
  { key: 'stories', color: V.purple, href: '/stories', from: 1 },
  { key: 'drawing', color: V.orange, href: '/drawing', from: 1 },
  { key: 'poems', color: V.pink, href: '/poems', from: 1 },
  { key: 'math', color: V.teal, href: '/math', from: 1 },
  { key: 'writing', color: V.purple, href: '/writing', from: 3 },
];

export default function Home() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const stars = useApp((s) => s.stars);
  const uiLang = useApp((s) => s.uiLang);
  const done = useApp((s) => s.today.activities);
  const [dance, setDance] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  if (!child) return null;
  const info = LANG_INFO[child.learningLang];

  const greet = () => {
    play('dance');
    void say(t('readyToLearn'), uiLang);
    setDance(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDance(false), 2600);
  };
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Tap label={t('myProfile')} onPress={() => router.push('/profile')} style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: C.white, borderWidth: 4, borderColor: V.gold, alignItems: 'center', justifyContent: 'center' }}>
          <Emoji size={32}>{child.avatar}</Emoji>
        </Tap>
        <Txt heading size={24} lines={1} style={{ flex: 1 }}>{t('hello', { name: child.nickname })}</Txt>
        <Tap label={`${t('stars')} ${stars}`} onPress={() => router.push('/rewards')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.white, borderRadius: 26, paddingHorizontal: 12, minHeight: 50, borderWidth: 3, borderColor: V.gold }}>
          <Star size={28} /><Txt size={22}>{toDigits(stars, uiLang)}</Txt>
        </Tap>
        <IconButton icon="🔒" size={48} label={t('parentDashboard')} onPress={() => router.push('/parent')} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 178 }}>
        <Tap silent label={MASCOT_NAME[info.mascot]} onPress={greet}><Mascot id={info.mascot} state={dance ? 'dancing' : 'happy'} size={146} /></Tap>
        <Card style={{ flex: 1, gap: 8, borderRadius: 26, borderBottomStartRadius: 4 }}>
          <Txt size={22}>{t('readyToLearn')}</Txt>
          <View accessible accessibilityLabel={`${t('dailyGoal')} ${Math.min(done, DAILY_GOAL)}/${DAILY_GOAL}`} style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: DAILY_GOAL }, (_, i) => <Star key={i} size={34} empty={i >= done} />)}
          </View>
        </Card>
      </View>
      {child.age <= 2 ? <Card color={C.mint}><Txt body size={15}>{`👨‍👧 ${t('parentHelp')}`}</Txt></Card> : null}

      <World places={PLACES.filter((p) => child.age >= p.from)} stars={stars} />
    </Screen>
  );
}

/** A path through the meadow with a place at every bend. One flower grows for every star, up to 40. */
function World({ places, stars }: { places: typeof PLACES; stars: number }) {
  const { t } = useTranslation();
  const { width: screen, content } = useSize();
  const wide = screen >= 700;
  const width = screen;
  const across = Math.min(content, screen);
  const disc = wide ? 170 : screen < 350 ? 116 : 136;
  const step = disc * (wide ? 1.05 : 0.98);
  const box = Math.min(disc + 40, across / 2 + 8);
  const top = 46;
  const height = top + step * (places.length - 1) + disc + 90;
  const x = (i: number) => width / 2 + across * (i % 2 ? 0.23 : -0.23);
  const y = (i: number) => top + step * i + disc / 2;

  const road = useMemo(() => {
    let d = `M${width * 0.5} 52 Q${x(0)} 56 ${x(0)} ${y(0)}`;
    for (let i = 1; i < places.length; i++) { const mid = (y(i - 1) + y(i)) / 2; d += ` C${x(i - 1)} ${mid + step * 0.25} ${x(i)} ${mid - step * 0.25} ${x(i)} ${y(i)}`; }
    return d;
  // The helpers depend only on these.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, across, step, disc, places.length]);

  return (
    // From edge to edge, over the page padding and the side margins of a tablet.
    <View style={{ marginHorizontal: -16 - (screen - across) / 2, marginBottom: -40, height }}>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        <Path d={`M0 44 Q${width * 0.25} 4 ${width * 0.55} 30 T${width} 22 V${height} H0 Z`} fill="#8EDB82" />
        <G opacity="0.55">{places.map((p, i) => <Ellipse key={p.key} cx={x(i + 1)} cy={y(i) + 10} rx={across * 0.2} ry={step * 0.3} fill="#A6E796" />)}</G>
        <Path d={road} stroke="#E2B878" strokeWidth={wide ? 48 : 36} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={road} stroke="#FFE4B0" strokeWidth={wide ? 38 : 28} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={road} stroke="#fff" strokeWidth="4" strokeDasharray="2 16" fill="none" strokeLinecap="round" />
        {places.map((p, i) => <Tree key={p.key} x={width / 2 + across * (i % 2 ? -0.41 : 0.42)} y={y(i) + disc * 0.1} pine={i % 3 === 1} />)}
        {Array.from({ length: Math.min(40, stars) }, (_, i) => <Flower key={i} x={width * (0.05 + ((i * 0.618) % 1) * 0.9)} y={70 + ((i * 0.381 + 0.17) % 1) * (height - 100)} color={['#FF6FA5', '#FFC21F', '#fff', '#9B7BF0', '#FF7A66'][i % 5]!} />)}
      </Svg>
      {places.map((p, i) => (
        <View key={p.key} style={{ position: 'absolute', top: top + step * i, left: x(i) - box / 2, width: box, alignItems: 'center' }}>
          <Bouncy delay={i * 70}>
            <Tap label={t(p.key)} onPress={() => router.push(p.href)} style={{ alignItems: 'center' }}>
              <View style={{ width: disc, height: disc, borderRadius: disc / 2, backgroundColor: C.white, borderWidth: 6, borderBottomWidth: 12, borderColor: p.color, alignItems: 'center', justifyContent: 'center' }}>
                <PlaceArt id={p.key} size={disc * 0.72} />
              </View>
              <View style={{ marginTop: -20, backgroundColor: p.color, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 3, borderWidth: 3, borderColor: C.white, maxWidth: box }}>
                <Txt center size={wide ? 18 : 17} lines={2} color={C.white}>{t(p.key)}</Txt>
              </View>
            </Tap>
          </Bouncy>
        </View>
      ))}
    </View>
  );
}

const Tree = ({ x, y, pine }: { x: number; y: number; pine: boolean }) => (
  <G transform={`translate(${x} ${y})`}>
    <Ellipse cx="0" cy="34" rx="20" ry="5" fill="#5DB45C" opacity="0.5" /><Path d="M-4 10 H4 V34 H-4 Z" fill="#A9693A" />
    {pine ? <G><Path d="M0 -34 L20 0 H-20 Z" fill="#2FA37A" /><Path d="M0 -16 L25 20 H-25 Z" fill="#26916B" /></G>
      : <G><Circle cx="0" cy="-8" r="23" fill="#3FAE62" /><Circle cx="-7" cy="-14" r="12" fill="#58C578" /><Circle cx="9" cy="-4" r="3" fill="#FF6B57" /><Circle cx="-9" cy="2" r="3" fill="#FF6B57" /></G>}
  </G>
);
const Flower = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <G transform={`translate(${x} ${y})`}>
    <Path d="M0 4 V15" stroke="#3E9A53" strokeWidth="2.500" strokeLinecap="round" />
    {[0, 72, 144, 216, 288].map((a) => <Circle key={a} cx={Math.sin((a * Math.PI) / 180) * 5} cy={-Math.cos((a * Math.PI) / 180) * 5} r="4" fill={color} />)}
    <Circle r="3.200" fill={color === '#FFC21F' ? '#E0662F' : '#FFC21F'} />
  </G>
);
