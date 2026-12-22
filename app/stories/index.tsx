import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid, Message, Screen, Tile, useLoad } from '../../src/components/ui';
import { allStories } from '../../src/content';
import { getRepo } from '../../src/database';
import { useApp, useLearningLang } from '../../src/stores/app';

export default function Stories() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const lang = useLearningLang();
  const fav = useLoad(async () => (child ? getRepo().favorites(child.id) : [] as string[]), [child?.id]);
  if (!child) return null;
  const mine = (id: string) => fav.data?.includes(`story.${id}`) ?? false;
  const list = allStories().filter((s) => child.age >= s.ageMin).sort((a, b) => Number(mine(b.id)) - Number(mine(a.id)));
  return (
    <Screen title={t('stories')}>
      {list.length ? (
        <Grid>
          {list.map((s) => <Tile key={s.id} emoji={s.emoji} title={s.title[lang]} note={mine(s.id) ? '❤️' : undefined} color={s.pages[0]!.sky} onPress={() => router.push({ pathname: '/stories/[id]', params: { id: s.id } })} />)}
        </Grid>
      ) : <Message text={t('empty')} />}
    </Screen>
  );
}
