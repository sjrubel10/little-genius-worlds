import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Check, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { useApp } from '../../src/stores/app';

/** Consent comes first: nothing about a child can be stored before it is given. */
export default function ParentSetup() {
  const { t } = useTranslation();
  const finish = useApp((s) => s.finishParentSetup);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    try {
      await finish();
      router.replace('/profile/create');
    } catch {
      setError(t('somethingWrong'));
      setBusy(false);
    }
  };
  return (
    <Screen title={t('parentSetup')}>
      <Card color={C.lilac} style={{ gap: 10 }}>
        <Txt body size={16}>{t('privacyBody')}</Txt>
        <Check label={t('consent')} value={consent} onChange={setConsent} />
      </Card>
      {consent ? (
        <Card style={{ gap: 10 }}>
          <Txt body center size={16}>{t('parentSetupBody')}</Txt>
          {error ? <Txt center size={15} color={C.red}>{error}</Txt> : null}
          <Button title={t('next')} busy={busy} onPress={() => void go()} />
        </Card>
      ) : null}
    </Screen>
  );
}
