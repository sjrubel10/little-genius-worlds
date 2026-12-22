import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid, Screen, Tile, useLoad } from '../../src/components/ui';
import { GAMES } from '../../src/core/games';
import { getRepo } from '../../src/database';
import { useApp } from '../../src/stores/app';

export default function Games() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const today = useApp((s) => s.today.activities);
  const report = useLoad(async () => new Map((child ? (await getRepo().report(child.id)).games : []).map((g) => [g.gameId, g.best])), [child?.id, today]);
  if (!child) return null;
  return (
    <Screen title={t('games')}>
      <Grid>
        {GAMES.filter((g) => child.age >= g.ageMin).map((g) => {
          const best = report.data?.get(g.id);
          return (
            <Tile key={g.id} emoji={g.emoji} color={g.color} title={t(`g_${g.id}`)} note={best ? t('best', { n: best }) : undefined}
              onPress={() => router.push({ pathname: '/games/[id]', params: { id: g.id } })} />
          );
        })}
      </Grid>
    </Screen>
  );
}
