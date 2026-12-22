import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Mascot } from '../../src/components/Mascot';
import { Button, Card, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';

const PAGES = [
  { key: 'onb1', color: C.sky, who: ['ellie', 'leo'] as const, state: 'happy' as const },
  { key: 'onb2', color: C.yellow, who: ['bobo', 'mimi'] as const, state: 'dancing' as const },
  { key: 'onb3', color: C.mint, who: ['ellie', 'mimi'] as const, state: 'encouraging' as const },
];

export default function Onboarding() {
  const { t } = useTranslation();
  const [at, setAt] = useState(0);
  const p = PAGES[at]!;
  return (
    <Screen title={t('appName')}>
      <Card color={p.color} style={{ flex: 1, minHeight: 380, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <View style={{ flexDirection: 'row' }}>{p.who.map((m) => <Mascot key={m} id={m} state={p.state} size={132} />)}</View>
        <Txt heading center size={28}>{t(`${p.key}Title`)}</Txt>
        <Txt body center size={18}>{t(`${p.key}Body`)}</Txt>
      </Card>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {PAGES.map((x, i) => <View key={x.key} style={{ width: i === at ? 28 : 12, height: 12, borderRadius: 6, backgroundColor: i === at ? C.purple : C.line }} />)}
      </View>
      <Button title={at === 2 ? t('start') : t('next')} onPress={() => (at === 2 ? router.push('/onboarding/parent') : setAt(at + 1))} />
    </Screen>
  );
}
