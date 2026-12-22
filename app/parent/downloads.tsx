import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bar, Button, Card, Loading, Screen, Txt, useLoad } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import type { PackInfo } from '../../src/content/schema';
import { getRepo } from '../../src/database';
import { DownloadError } from '../../src/services/downloads/manager';
import { cloudConfigured, firebase } from '../../src/services/firebase';
import { fetchCatalogue } from '../../src/services/firebase/gateway';
import { downloads, useApp } from '../../src/stores/app';

const BUILT_IN = ['alphabet', 'numbers', 'math', 'writing', 'poems', 'stories', 'games', 'drawing'];
const mb = (n: number) => `${(n / 1_000_000).toFixed(1)} MB`;

export default function Downloads() {
  const { t } = useTranslation();
  return (
    <Screen title={t('downloads')}>
      <Card style={{ gap: 8 }}>
        <Txt heading>{t('builtIn')}</Txt>
        {BUILT_IN.map((k) => <Txt key={k} body size={16}>{`✅ ${t(k)}`}</Txt>)}
      </Card>
      <Txt heading size={21}>{t('morePacks')}</Txt>
      {cloudConfigured ? <Packs /> : <Card color={C.yellow}><Txt body size={16}>{t('packsNeedCloud')}</Txt></Card>}
    </Screen>
  );
}

function Packs() {
  const { t } = useTranslation();
  const uiLang = useApp((s) => s.uiLang);
  const list = useLoad(async () => ({ packs: await fetchCatalogue(firebase().db), have: await getRepo().downloads() }), []);
  const [active, setActive] = useState<{ id: string; at: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!list.data) return <Loading error={list.error} retry={list.reload} />;
  if (!list.data.packs.length) return <Txt body>{t('empty')}</Txt>;
  const run = async (id: string, work: () => Promise<void>) => {
    setError(null);
    setActive({ id, at: 0 });
    try { await work(); } catch (e) { setError(t(e instanceof DownloadError && e.code === 'storage' ? 'lowStorage' : 'downloadFailed')); }
    setActive(null);
    list.reload();
  };
  const install = (p: PackInfo) => run(p.id, () => downloads().install(p, (at) => setActive({ id: p.id, at })));
  return (
    <View style={{ gap: 12 }}>
      {error ? <Txt body color={C.red}>{error}</Txt> : null}
      {list.data.packs.map((p) => {
        const mine = list.data!.have.find((h) => h.contentId === p.id);
        const current = mine && mine.version >= p.version;
        return (
          <Card key={p.id} style={{ gap: 10 }}>
            <Txt>{p.title[uiLang]}</Txt><Txt body size={14} color={C.soft}>{`v${p.version} • ${mb(p.sizeBytes)}`}</Txt>
            {active?.id === p.id ? <Bar value={active.at} /> : current
              ? <Button kind="soft" icon="✅" title={`${t('downloaded')} — ${t('delete')}`} disabled={active !== null} onPress={() => void run(p.id, () => downloads().remove(p.id))} />
              : <Button icon="⬇️" title={t('download')} disabled={active !== null} onPress={() => void install(p)} />}
          </Card>
        );
      })}
    </View>
  );
}
