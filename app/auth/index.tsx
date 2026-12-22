import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Check, Dialog, Field, Screen, Txt, useLoad } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { getRepo } from '../../src/database';
import { cloudConfigured, deleteParentAccount, loginParent, logoutParent, registerParent, resetPassword } from '../../src/services/firebase';
import { useApp } from '../../src/stores/app';

export default function Account() {
  const { t } = useTranslation();
  const user = useApp((s) => s.cloudUser);
  return (
    <Screen title={t('account')}>
      {!cloudConfigured ? <Card color={C.yellow}><Txt body size={16}>{t('cloudOff')}</Txt></Card> : user ? <SignedIn email={user.email} /> : <SignIn />}
    </Screen>
  );
}

function SignIn() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());
  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    setNote(null);
    try { await work(); if (done) setNote({ ok: true, text: done }); } catch { setNote({ ok: false, text: t('authFailed') }); }
    setBusy(false);
  };
  return (
    <Card style={{ gap: 14 }}>
      <Field label={t('email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      <Check label={t('cloudConsent')} value={consent} onChange={setConsent} />
      {note ? <Txt body size={15} color={note.ok ? C.green : C.red}>{note.text}</Txt> : null}
      <Button title={t('signIn')} busy={busy} disabled={!valid || !password || !consent} onPress={() => void run(() => loginParent(email, password))} />
      <Button kind="soft" title={t('signUp')} disabled={busy || !valid || password.length < 8 || !consent} onPress={() => void run(() => registerParent(email, password))} />
      <Button kind="soft" title={t('resetPassword')} disabled={busy || !valid} onPress={() => void run(() => resetPassword(email).catch((e: { code?: string }) => { if (e.code !== 'auth/user-not-found') throw e; }), t('resetSent'))} />
    </Card>
  );
}

function SignedIn({ email }: { email: string | null }) {
  const { t } = useTranslation();
  const sync = useApp((s) => s.sync);
  const runSync = useApp((s) => s.runSync);
  const pending = useLoad(() => getRepo().pendingCount(), [sync]);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await deleteParentAccount(password); setAsking(false); } catch { setError(t('authFailed')); }
    setBusy(false);
  };
  return (
    <>
      <Card style={{ gap: 10 }}>
        <Txt>{email ?? ''}</Txt>
        <Txt body size={16} color={sync === 'failed' ? C.red : C.soft}>{sync === 'failed' ? t('syncFailed') : pending.data ? t('pending', { n: pending.data }) : `✅ ${t('synced')}`}</Txt>
        <Button title={t('syncNow')} busy={sync === 'busy'} onPress={() => void runSync()} />
      </Card>
      <Button kind="soft" title={t('signOut')} onPress={() => void logoutParent()} />
      <Button kind="danger" title={t('deleteAccount')} onPress={() => setAsking(true)} />
      <Dialog visible={asking} title={t('deleteAccount')} onClose={() => setAsking(false)}>
        <Txt body size={15}>{t('deleteAccountConfirm')}</Txt>
        <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" error={error} />
        <Button kind="danger" title={t('delete')} busy={busy} disabled={!password} onPress={() => void remove()} />
        <Button kind="soft" title={t('cancel')} onPress={() => setAsking(false)} />
      </Dialog>
    </>
  );
}
