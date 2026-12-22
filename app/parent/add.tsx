import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChildForm } from '../../src/components/ChildForm';
import { Screen } from '../../src/components/ui';

export default function AddChild() {
  const { t } = useTranslation();
  return <Screen title={t('addChild')}><ChildForm onSaved={() => router.back()} /></Screen>;
}
