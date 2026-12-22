import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chips, Grid, Message, Screen, Tile, useLoad } from '../../src/components/ui';
import { LANG_INFO } from '../../src/constants/theme';
import { allPoems } from '../../src/content';
import { getRepo } from '../../src/database';
import { useApp } from '../../src/stores/app';
import { LANGS, type Lang } from '../../src/types';

export default function Poems() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const [lang, setLang] = useState<Lang>(child?.learningLang ?? 'bn');
  const fav = useLoad(async () => (child ? getRepo().favorites(child.id) : [] as string[]), [child?.id]);
  if (!child) return null;
  const mine = (id: string) => fav.data?.includes(`poem.${id}`) ?? false;
  const list = allPoems().filter((p) => p.language === lang && child.age >= p.ageMin).sort((a, b) => Number(mine(b.id)) - Number(mine(a.id)));
  return (
    <Screen title={t('poems')}>
      <Chips items={LANGS.map((l) => ({ id: l, label: LANG_INFO[l].native }))} value={lang} onChange={setLang} />
      {list.length ? (
        <Grid>
          {list.map((p) => <Tile key={p.id} emoji={p.emoji} title={p.title} note={mine(p.id) ? '❤️' : undefined} color={p.color} onPress={() => router.push({ pathname: '/poems/[id]', params: { id: p.id } })} />)}
        </Grid>
      ) : <Message text={t('empty')} />}
    </Screen>
  );
}
