import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Grid, LangCard, Screen } from '../../src/components/ui';
import { useApp } from '../../src/stores/app';
import { LANGS } from '../../src/types';

export default function LanguageSchool() {
  const { t } = useTranslation();
  const current = useApp((s) => s.child?.learningLang);
  const setLang = useApp((s) => s.setLearningLang);
  return (
    <Screen title={t('languageSchool')}>
      <Grid>
        {LANGS.map((l) => (
          <LangCard key={l} lang={l} selected={l === current} onPress={() => void setLang(l).then(() => router.push({ pathname: '/languages/[code]', params: { code: l } }))} />
        ))}
      </Grid>
    </Screen>
  );
}
