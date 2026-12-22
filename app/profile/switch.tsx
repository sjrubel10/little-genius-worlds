import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Grid, Screen, Tile } from '../../src/components/ui';
import { LANG_INFO } from '../../src/constants/theme';
import { useApp } from '../../src/stores/app';

export default function SwitchChild() {
  const { t } = useTranslation();
  const children = useApp((s) => s.children);
  const select = useApp((s) => s.selectChild);
  return (
    <Screen title={t('whoIsPlaying')}>
      <Grid>
        {children.map((c) => (
          <Tile key={c.id} emoji={c.avatar} title={c.nickname} note={LANG_INFO[c.learningLang].native} color={LANG_INFO[c.learningLang].color}
            onPress={() => void select(c.id).then(() => router.replace('/home'))} />
        ))}
      </Grid>
      <Button kind="soft" icon="🔒" title={t('addChild')} onPress={() => router.push('/parent')} />
    </Screen>
  );
}
