import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid, Screen, Tile, useLoad } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { MATH_TOPICS } from '../../src/content';
import { getRepo } from '../../src/database';
import { useApp } from '../../src/stores/app';

const COLORS = [C.yellow, C.mint, C.sky, C.peach, C.lilac, C.pink];

export default function MathHome() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const stars = useApp((s) => s.stars);
  const best = useLoad(async () => new Map((child ? await getRepo().progress(child.id) : []).map((p) => [p.lessonId, p.score])), [child?.id, stars]);
  if (!child) return null;
  return (
    <Screen title={t('math')}>
      <Grid>
        {MATH_TOPICS.filter((m) => child.age >= m.ageMin).map((m, i) => {
          const score = best.data?.get(`math.${m.id}`);
          return <Tile key={m.id} emoji={m.emoji} title={t(m.id)} color={COLORS[i % 6]!} note={score ? t('best', { n: score }) : undefined} done={!!score}
            onPress={() => router.push({ pathname: '/math/[topic]', params: { topic: m.id } })} />;
        })}
      </Grid>
    </Screen>
  );
}
