import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Mascot } from '../../src/components/Mascot';
import { Card, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import photoCredits from '../../src/content/photo-credits.json';
import voiceCredits from '../../src/content/voice-credits.json';

/** Licences that ask to name the authors. Shown to parents only; no links, so children cannot leave the app. */
const LANGUAGE_NAMES: Record<string, string> = { bn: 'Bengali', en: 'English', ar: 'Arabic', hi: 'Hindi' };
const CREDITS = [
  ...Object.entries(voiceCredits as Record<string, { speakers: string[]; model: string | null }>).flatMap(([lang, c]) => [
    ...(c.speakers.length ? [`${LANGUAGE_NAMES[lang]} words: native speakers on Lingua Libre (Wikimedia Commons): ${c.speakers.join(', ')}.`] : []),
    ...(c.model ? [`${LANGUAGE_NAMES[lang]} sentences: ${c.model}.`] : []),
  ]),
  'Pictures: Microsoft Fluent Emoji 3D (MIT).',
  'Photos: Wikimedia Commons, cut to a square and made smaller:',
  ...Object.entries(photoCredits).map(([id, c]) => `• ${id.replace(/-/g, ' ')}: ${c.author}, ${c.licence}`),
];

export default function About() {
  const { t } = useTranslation();
  return (
    <Screen title={t('about')}>
      <View style={{ flexDirection: 'row', justifyContent: 'center' }}><Mascot id="ellie" size={80} /><Mascot id="leo" size={80} /><Mascot id="bobo" size={80} /><Mascot id="mimi" size={80} /></View>
      <Card style={{ gap: 6 }}><Txt heading center size={24}>{t('appName')}</Txt><Txt body center>{t('aboutBody')}</Txt><Txt body center size={14} color={C.soft}>{`v${Constants.expoConfig?.version ?? ''}`}</Txt></Card>
      <Card color={C.mint} style={{ gap: 6 }}><Txt heading>{t('privacy')}</Txt><Txt body size={16}>{t('privacyBody')}</Txt></Card>
      <Card color={C.sky} style={{ gap: 6 }}><Txt heading>{t('help')}</Txt><Txt body size={16}>{t('helpBody')}</Txt></Card>
      <Card color={C.lilac} style={{ gap: 6 }}><Txt heading>{t('credits')}</Txt>{CREDITS.map((line) => <Txt key={line} body size={14}>{line}</Txt>)}</Card>
    </Screen>
  );
}
