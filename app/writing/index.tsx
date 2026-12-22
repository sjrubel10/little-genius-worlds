import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid, Screen, Tile } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { useApp } from '../../src/stores/app';

const MODES = [
  { id: 'letters', key: 'writeLetters', emoji: '🔤', color: C.sky, from: 1 },
  { id: 'numbers', key: 'writeNumbers', emoji: '🔢', color: C.yellow, from: 1 },
  { id: 'copy', key: 'writeCopy', emoji: '👀', color: C.mint, from: 4 },
  { id: 'dots', key: 'connectDots', emoji: '✨', color: C.pink, from: 1 },
  { id: 'words', key: 'writeWords', emoji: '📝', color: C.peach, from: 5 },
  { id: 'sentences', key: 'writeSentences', emoji: '📄', color: C.lilac, from: 6 },
  { id: 'free', key: 'writeFree', emoji: '🖊️', color: C.white, from: 1 },
] as const;

export default function WritingAcademy() {
  const { t } = useTranslation();
  const age = useApp((s) => s.child?.age ?? 5);
  return (
    <Screen title={t('writing')}>
      <Grid>{MODES.filter((m) => age >= m.from).map((m) => <Tile key={m.id} emoji={m.emoji} title={t(m.key)} color={m.color} onPress={() => router.push({ pathname: '/writing/[mode]', params: { mode: m.id } })} />)}</Grid>
    </Screen>
  );
}
