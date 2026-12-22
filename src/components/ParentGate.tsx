import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { C } from '../constants/theme';
import { confirmPassword } from '../services/firebase';
import { pin } from '../services/storage/pin';
import { useApp } from '../stores/app';
import { PinPad } from './PinPad';
import { Button, Card, Confirm, Dialog, Field, Screen, Txt } from './ui';

export function ParentGate() {
  const { t } = useTranslation();
  const user = useApp((s) => s.cloudUser);
  const eraseAll = useApp((s) => s.eraseAll);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [erase, setErase] = useState(false);
  const [password, setPassword] = useState('');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const onPin = async (value: string) => {
    const r = await pin.check(value);
    if (r.ok) return useApp.setState({ gateOpen: true });
    setWait(r.waitSeconds);
    setError(t('pinWrong'));
  };
  const verify = async () => {
    setBusy(true);
    try { await confirmPassword(password); setVerified(true); setError(null); } catch { setError(t('authFailed')); }
    setBusy(false);
  };
  if (verified)
    return <Screen title={t('newPin')}><PinPad label={t('newPin')} onPin={(p) => void pin.save(p).then(() => useApp.setState({ gateOpen: true }))} /></Screen>;
  return (
    <Screen title={t('parentGate')} color={C.lilac}>
      <Card style={{ gap: 12 }}>
        <PinPad label={t('enterPin')} disabled={wait > 0} error={wait ? t('pinLocked', { s: wait }) : error} onPin={(p) => void onPin(p)} />
        <Button kind="soft" title={t('forgotPin')} onPress={() => setForgot(true)} />
      </Card>
      <Dialog visible={forgot && !erase} title={t('forgotPin')} onClose={() => setForgot(false)}>
        <Txt body size={15}>{t('forgotPinBody')}</Txt>
        {user ? (
          <>
            <Field label={t('password')} secureTextEntry value={password} onChangeText={setPassword} error={error} autoCapitalize="none" />
            <Button title={t('newPin')} busy={busy} disabled={!password} onPress={() => void verify()} />
          </>
        ) : null}
        <Button kind="danger" title={t('eraseAll')} onPress={() => setErase(true)} />
        <Button kind="soft" title={t('cancel')} onPress={() => setForgot(false)} />
      </Dialog>
      <Confirm visible={erase} title={t('eraseAll')} body={t('eraseConfirm')} onNo={() => setErase(false)}
        onYes={() => void eraseAll().then(() => router.replace('/'))} />
    </Screen>
  );
}
