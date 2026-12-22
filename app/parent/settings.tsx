import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Check, Chips, Confirm, Screen, Txt } from '../../src/components/ui';
import { LANG_INFO } from '../../src/constants/theme';
import { useApp } from '../../src/stores/app';
import { LANGS } from '../../src/types';

export default function Settings() {
  const { t } = useTranslation();
  const s = useApp();
  const [erasing, setErasing] = useState(false);
  return (
    <Screen title={t('settings')}>
      <Card style={{ gap: 12 }}>
        <Txt>{t('appLanguage')}</Txt>
        <Chips items={LANGS.map((l) => ({ id: l, label: LANG_INFO[l].native }))} value={s.uiLang} onChange={(l) => void s.setUiLang(l)} />
      </Card>
      {s.child ? (
        <Card style={{ gap: 12 }}>
          <Txt>{`${t('learningLanguage')} — ${s.child.nickname}`}</Txt>
          <Chips items={LANGS.map((l) => ({ id: l, label: LANG_INFO[l].native }))} value={s.child.learningLang} onChange={(l) => void s.setLearningLang(l)} />
        </Card>
      ) : null}
      <Card style={{ gap: 6 }}>
        <Check label={t('soundEffects')} value={s.effects} onChange={(v) => void s.setPref('effects', v)} />
        <Check label={t('voice')} value={s.voice} onChange={(v) => void s.setPref('voice', v)} />
        <Check label={t('reduceMotion')} value={s.reduceMotion} onChange={(v) => void s.setPref('reduceMotion', v)} />
      </Card>
      <Button kind="danger" title={t('eraseAll')} onPress={() => setErasing(true)} />
      <Confirm visible={erasing} title={t('eraseAll')} body={t('eraseConfirm')} onNo={() => setErasing(false)} onYes={() => void s.eraseAll().then(() => router.replace('/'))} />
    </Screen>
  );
}
