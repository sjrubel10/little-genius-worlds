import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PinPad } from '../../src/components/PinPad';
import { Button, Card, Check, Chips, Confirm, Dialog, Screen, Txt } from '../../src/components/ui';
import { LANG_INFO } from '../../src/constants/theme';
import { pin } from '../../src/services/storage/pin';
import { useApp } from '../../src/stores/app';
import { LANGS } from '../../src/types';

export default function Settings() {
  const { t } = useTranslation();
  const s = useApp();
  const [changing, setChanging] = useState(false);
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
      <Button kind="soft" icon="🔑" title={t('changePin')} onPress={() => setChanging(true)} />
      <Button kind="danger" title={t('eraseAll')} onPress={() => setErasing(true)} />
      <Dialog visible={changing} title={t('changePin')} onClose={() => setChanging(false)}>
        <PinPad label={t('newPin')} onPin={(p) => void pin.save(p).then(() => setChanging(false))} />
        <Button kind="soft" title={t('cancel')} onPress={() => setChanging(false)} />
      </Dialog>
      <Confirm visible={erasing} title={t('eraseAll')} body={t('eraseConfirm')} onNo={() => setErasing(false)} onYes={() => void s.eraseAll().then(() => router.replace('/'))} />
    </Screen>
  );
}
