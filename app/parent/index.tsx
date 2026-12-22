import { router, type Href } from 'expo-router';
import { useNetworkState } from 'expo-network';
import { useTranslation } from 'react-i18next';
import { Button, Card, Grid, Screen, Tile, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { toDigits } from '../../src/core/text';
import { useApp } from '../../src/stores/app';

const LINKS: { key: string; emoji: string; href: Href; color: string }[] = [
  { key: 'account', emoji: '☁️', href: '/auth', color: C.sky },
  { key: 'downloads', emoji: '⬇️', href: '/parent/downloads', color: C.mint },
  { key: 'settings', emoji: '⚙️', href: '/parent/settings', color: C.yellow },
  { key: 'about', emoji: 'ℹ️', href: '/parent/about', color: C.peach },
];

export default function ParentHome() {
  const { t } = useTranslation();
  const children = useApp((s) => s.children);
  const uiLang = useApp((s) => s.uiLang);
  const net = useNetworkState();
  return (
    <Screen title={t('parentDashboard')}>
      {net.isConnected === false ? <Card color={C.yellow}><Txt body size={15}>{`📴 ${t('offlineNow')}`}</Txt></Card> : null}
      <Txt heading size={21}>{t('childProfiles')}</Txt>
      <Grid>
        {children.map((c) => <Tile key={c.id} emoji={c.avatar} title={c.nickname} note={`${t('report')} • ${toDigits(c.age, uiLang)}`} color={C.lilac} onPress={() => router.push({ pathname: '/parent/child/[id]', params: { id: c.id } })} />)}
      </Grid>
      <Button kind="soft" icon="➕" title={t('addChild')} onPress={() => router.push('/parent/add')} />
      <Grid>{LINKS.map((l) => <Tile key={l.key} emoji={l.emoji} title={t(l.key)} color={l.color} onPress={() => router.push(l.href)} />)}</Grid>
    </Screen>
  );
}
