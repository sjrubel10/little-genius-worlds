import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Heart } from '../../src/components/Heart';
import { useElapsed } from '../../src/components/learn';
import { Mascot } from '../../src/components/Mascot';
import { Button, Card, Emoji, IconButton, Screen, Tap, Txt } from '../../src/components/ui';
import { C, LANG_INFO } from '../../src/constants/theme';
import { allPoems } from '../../src/content';
import { hush, say } from '../../src/services/audio';
import { useApp } from '../../src/stores/app';

export default function PoemScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const poem = allPoems().find((p) => p.id === id);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const [line, setLine] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const repeatRef = useRef(repeat);
  useEffect(() => { repeatRef.current = repeat; }, [repeat]);
  /** Changes whenever playback stops or restarts, which ends any older loop. */
  const run = useRef(0);
  useEffect(() => () => { run.current++; hush(); }, []);
  if (!poem) return <Redirect href="/poems" />;

  const stop = () => { run.current++; hush(); setPlaying(false); };
  const start = async (from: number) => {
    const mine = ++run.current;
    setPlaying(true);
    for (let i = from; ; i++) {
      if (i === poem.lines.length) {
        void finish(`poem.${poem.id}`, { score: 100, seconds: time.seconds() });
        time.restart();
        if (!repeatRef.current) break;
        i = 0;
      }
      setLine(i);
      const spoken = await say(poem.lines[i]!, poem.language, 0.75);
      if (mine !== run.current) return;
      // Without a voice the lines still light up at reading speed.
      if (!spoken) await new Promise((r) => setTimeout(r, 2200));
      if (mine !== run.current) return;
    }
    setLine(-1);
    setPlaying(false);
  };
  return (
    <Screen title={poem.title} right={<Heart contentId={`poem.${poem.id}`} />}>
      <Card color={poem.color} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' }}>
          <Mascot id={LANG_INFO[poem.language].mascot} state={playing ? 'dancing' : 'idle'} size={120} /><Emoji size={56}>{poem.emoji}</Emoji>
        </View>
        {poem.lines.map((l, i) => <Line key={i} text={l} active={i === line} onPress={() => { stop(); setLine(i); void say(l, poem.language, 0.7); }} />)}
      </Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button style={{ flex: 1 }} icon={playing ? '⏸️' : '▶️'} title={playing ? t('pause') : t('play')} onPress={() => (playing ? stop() : void start(Math.max(0, line)))} />
        <IconButton icon="🔁" label={t('repeat')} selected={repeat} onPress={() => setRepeat(!repeat)} />
      </View>
      <Txt body center size={15} color={C.soft}>{t('sayIt')}</Txt>
    </Screen>
  );
}

function Line({ text, active, onPress }: { text: string; active: boolean; onPress(): void }) {
  const style = useAnimatedStyle(() => ({
    backgroundColor: withTiming(active ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0)', { duration: 220 }),
    transform: [{ scale: withTiming(active ? 1.03 : 1, { duration: 220 }) }],
  }));
  return (
    <Tap silent label={text} selected={active} onPress={onPress}>
      <Animated.View style={[{ borderRadius: 18, paddingVertical: 6, paddingHorizontal: 12 }, style]}>
        <Txt center size={23} color={active ? C.purpleDark : C.ink}>{text}</Txt>
      </Animated.View>
    </Tap>
  );
}
