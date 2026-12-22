import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChildForm } from '../../src/components/ChildForm';
import { Screen } from '../../src/components/ui';
import { useApp } from '../../src/stores/app';

/** First profile only. Further children are added from the PIN-protected parent area. */
export default function CreateChild() {
  const { t } = useTranslation();
  const { parentReady, select, any } = { parentReady: useApp((s) => s.parentReady), select: useApp((s) => s.selectChild), any: useApp((s) => s.children.length > 0 && s.child !== null) };
  if (!parentReady) return <Redirect href="/" />;
  if (any) return <Redirect href="/home" />;
  return (
    <Screen title={t('createChild')} back={false}>
      <ChildForm onSaved={(c) => void select(c.id).then(() => router.replace('/home'))} />
    </Screen>
  );
}
