import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useElapsed } from '../../src/components/learn';
import { Button, Card, Chips, Emoji, Grid, Screen, Tap, Txt } from '../../src/components/ui';
import { C, LANG_INFO } from '../../src/constants/theme';
import { toDigits } from '../../src/core/text';
import { say } from '../../src/services/audio';
import { useApp, useLearningLang } from '../../src/stores/app';
import { LANGS, type Lang } from '../../src/types';

const GOAL = 10;

export default function Numbers() {
  const { t } = useTranslation();
  const learning = useLearningLang();
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const [style, setStyle] = useState<Lang>(learning);
  const [page, setPage] = useState(0);
  const [n, setN] = useState(1);
  const [heard, setHeard] = useState<Record<string, true>>({});
  const paid = useRef(new Set<Lang>());
  const count = Object.keys(heard).filter((k) => k.startsWith(style)).length;
  useEffect(() => {
    if (count < GOAL || paid.current.has(style)) return;
    paid.current.add(style);
    void finish(`${style}.numbers`, { score: 100, seconds: time.seconds() });
  }, [count, style, finish, time]);
  const open = (v: number) => {
    setN(v);
    setHeard((h) => ({ ...h, [style + v]: true }));
    void say(String(v), style);
  };
  return (
    <Screen title={t('numbers')}>
      <Chips items={LANGS.map((l) => ({ id: l, label: `${toDigits(123, l)} ${LANG_INFO[l].native}` }))} value={style} onChange={setStyle} />
      <Card color={C.yellow} style={{ alignItems: 'center', gap: 6 }}>
        <Txt center size={84} color={C.purpleDark}>{toDigits(n, style)}</Txt>
        {n <= 20 ? <Emoji size={n > 10 ? 24 : 32}>{Array(n).fill('🍎').join('')}</Emoji> : null}
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
          <Button icon="🔊" title={t('listen')} onPress={() => open(n)} style={{ flex: 1 }} />
          {n < 10 ? <Button kind="soft" icon="✍️" title={t('trace')} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/writing/[mode]', params: { mode: 'numbers', char: toDigits(n, style) } })} /> : null}
        </View>
      </Card>
      <Chips items={Array.from({ length: 10 }, (_, i) => ({ id: i, label: toDigits(`${i * 10 + 1}–${i * 10 + 10}`, style) }))} value={page} onChange={setPage} />
      <Grid min={94}>
        {Array.from({ length: 10 }, (_, i) => page * 10 + i + 1).map((v) => (
          <Tap key={v} label={toDigits(v, style)} selected={v === n} onPress={() => open(v)}
            style={{ minHeight: 76, borderRadius: 22, backgroundColor: v === n ? C.purple : C.white, borderWidth: 3, borderColor: heard[style + v] ? C.green : C.line, alignItems: 'center', justifyContent: 'center' }}>
            <Txt center size={30} color={v === n ? C.white : C.ink}>{toDigits(v, style)}</Txt>
          </Tap>
        ))}
      </Grid>
    </Screen>
  );
}
