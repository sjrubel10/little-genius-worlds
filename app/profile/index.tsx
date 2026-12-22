import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bar, Button, Card, Chips, Emoji, Screen, Txt } from '../../src/components/ui';
import { C, LANG_INFO } from '../../src/constants/theme';
import { levelFromStars } from '../../src/core/rules';
import { useApp } from '../../src/stores/app';
import { LANGS } from '../../src/types';

export default function Profile() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const stars = useApp((s) => s.stars);
  const setLang = useApp((s) => s.setLearningLang);
  if (!child) return null;
  const { level, into, need } = levelFromStars(stars);
  return (
    <Screen title={t('myProfile')}>
      <Card color={LANG_INFO[child.learningLang].color} style={{ alignItems: 'center', gap: 8 }}>
        <Emoji size={80}>{child.avatar}</Emoji>
        <Txt center size={28}>{child.nickname}</Txt>
        <Txt center>{`${t('level', { n: level })}  •  ⭐ ${stars}`}</Txt>
        <View style={{ alignSelf: 'stretch' }}><Bar value={into / need} /></View>
      </Card>
      <Card style={{ gap: 12 }}>
        <Txt>{t('learningLanguage')}</Txt>
        <Chips items={LANGS.map((l) => ({ id: l, label: LANG_INFO[l].native }))} value={child.learningLang} onChange={(l) => void setLang(l)} />
      </Card>
      <Button icon="🏅" title={t('rewards')} onPress={() => router.push('/rewards')} />
      <Button kind="soft" icon="👥" title={t('switchChild')} onPress={() => router.push('/profile/switch')} />
      <Txt body center size={14} color={C.soft}>{t('tagline')}</Txt>
    </Screen>
  );
}
