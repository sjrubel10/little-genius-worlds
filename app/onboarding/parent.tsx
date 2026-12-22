import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PinPad } from '../../src/components/PinPad';
import { Card, Check, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { useApp } from '../../src/stores/app';

/** Consent comes first: nothing about a child can be stored before it is given. */
export default function ParentSetup() {
  const { t } = useTranslation();
  const finish = useApp((s) => s.finishParentSetup);
  const [consent, setConsent] = useState(false);
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onPin = async (pin: string) => {
    if (!first) { setFirst(pin); setError(null); return; }
    if (pin !== first) { setFirst(null); setError(t('pinMismatch')); return; }
    try {
      await finish(pin);
      router.replace('/profile/create');
    } catch {
      setFirst(null);
      setError(t('somethingWrong'));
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
          <PinPad key={first ? 'b' : 'a'} label={first ? t('pinConfirm') : t('newPin')} error={error} onPin={(p) => void onPin(p)} />
        </Card>
      ) : null}
    </Screen>
  );
}
