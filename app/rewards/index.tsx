import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Mascot } from '../../src/components/Mascot';
import { Star } from '../../src/components/Art';
import { Bouncy, Bar, Card, Emoji, Grid, Loading, Screen, Txt, useLoad } from '../../src/components/ui';
import { C, LANG_INFO } from '../../src/constants/theme';
import { BADGES, DAILY_GOAL, levelFromStars } from '../../src/core/rules';
import { getRepo } from '../../src/database';
import { toDigits } from '../../src/core/text';
import { useApp } from '../../src/stores/app';

export default function Rewards() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const stars = useApp((s) => s.stars);
  const today = useApp((s) => s.today.activities);
  const uiLang = useApp((s) => s.uiLang);
  const list = useLoad(async () => (child ? getRepo().rewards(child.id) : []), [child?.id, stars]);
  if (!child) return null;
  const { level, into, need } = levelFromStars(stars);
  const has = (id: string) => list.data?.some((r) => r.type === 'badge' && r.name === id) ?? false;
  const certificates = list.data?.filter((r) => r.type === 'certificate') ?? [];
  const date = (ms: number) => new Date(ms).toLocaleDateString(uiLang);
  return (
    <Screen title={t('rewards')}>
      <Card color={C.yellow} style={{ alignItems: 'center', gap: 8 }}>
        <Bouncy><Star size={96} /></Bouncy>
        <Txt center size={34}>{toDigits(stars, uiLang)}</Txt>
        <Txt center>{t('level', { n: level })}</Txt>
        <View style={{ alignSelf: 'stretch' }}><Bar value={into / need} /></View>
      </Card>
      <Card style={{ gap: 8 }}><Txt>{`${t('dailyGoal')}: ${toDigits(`${Math.min(today, DAILY_GOAL)}/${DAILY_GOAL}`, uiLang)}`}</Txt><Bar value={today / DAILY_GOAL} color={C.green} /></Card>
      {!list.data ? <Loading error={list.error} retry={list.reload} /> : (
        <>
          <Txt heading size={22}>{t('badges')}</Txt>
          <Grid min={130}>
            {BADGES.map((b) => (
              <View key={b.id} accessible accessibilityLabel={`${t(`b_${b.id}`)} ${has(b.id) ? '✓' : ''}`} style={{ opacity: has(b.id) ? 1 : 0.4 }}>
                <Card color={has(b.id) ? C.mint : C.white} style={{ alignItems: 'center', minHeight: 126 }}><Emoji size={42}>{b.emoji}</Emoji><Txt center size={16}>{t(`b_${b.id}`)}</Txt></Card>
              </View>
            ))}
          </Grid>
          {certificates.length ? <Txt heading size={22}>{t('certificates')}</Txt> : null}
          {certificates.map((c) => (
            <Card key={c.id} style={{ borderWidth: 6, borderColor: C.gold, alignItems: 'center', gap: 6 }}>
              <Mascot id={LANG_INFO[child.learningLang].mascot} state="celebrating" size={96} />
              <Txt center size={26} color={C.purpleDark}>{t(`b_${c.name}`)}</Txt>
              <Txt body center>{t('certificateBody', { name: child.nickname })}</Txt>
              <Txt body center size={14} color={C.soft}>{date(c.earnedAt)}</Txt>
            </Card>
          ))}
          <Txt heading size={22}>{t('history')}</Txt>
          <Card style={{ gap: 8 }}>
            {list.data.length === 0 ? <Txt body>{t('empty')}</Txt> : list.data.slice(0, 20).map((r) => (
              <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt body size={16}>{r.type === 'star' ? '⭐'.repeat(r.points) : r.type === 'badge' ? `🏅 ${t(`b_${r.name}`)}` : `📜 ${t(`b_${r.name}`)}`}</Txt>
                <Txt body size={14} color={C.soft}>{date(r.earnedAt)}</Txt>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
