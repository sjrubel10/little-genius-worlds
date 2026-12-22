import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Grid, LangCard, Screen } from '../../src/components/ui';
import { useApp } from '../../src/stores/app';
import { LANGS } from '../../src/types';

export default function ChooseLanguage() {
  const { t } = useTranslation();
  const uiLang = useApp((s) => s.uiLang);
  const setUiLang = useApp((s) => s.setUiLang);
  return (
    <Screen title={t('chooseLanguage')} back={false}>
      <Grid>{LANGS.map((l) => <LangCard key={l} lang={l} selected={l === uiLang} onPress={() => void setUiLang(l)} />)}</Grid>
      <Button title={t('next')} onPress={() => { void setUiLang(uiLang); router.push('/onboarding'); }} />
    </Screen>
  );
}
