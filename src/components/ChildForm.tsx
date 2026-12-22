import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AVATARS, C } from '../constants/theme';
import { nicknameSchema } from '../content/schema';
import { toDigits } from '../core/text';
import { useApp } from '../stores/app';
import { LANGS, type Child, type Lang } from '../types';
import { Button, Chips, Emoji, Field, Grid, LangCard, Tap, Txt } from './ui';

export function ChildForm({ child, onSaved }: { child?: Child; onSaved(c: Child): void }) {
  const { t } = useTranslation();
  const uiLang = useApp((s) => s.uiLang);
  const save = useApp((s) => s.saveChild);
  const [nickname, setNickname] = useState(child?.nickname ?? '');
  const [age, setAge] = useState(child?.age ?? 5);
  const [avatar, setAvatar] = useState(child?.avatar ?? AVATARS[0]!);
  const [learningLang, setLang] = useState<Lang>(child?.learningLang ?? uiLang);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!nicknameSchema.safeParse(nickname).success) return setError(t('nicknameError'));
    setBusy(true);
    try {
      onSaved(await save({ nickname, age, avatar, learningLang }, child?.id));
    } catch {
      setError(t('somethingWrong'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 20 }}>
      <Field label={t('nickname')} hint={t('nicknameHint')} error={error} value={nickname} maxLength={20} autoCorrect={false}
        onChangeText={(v) => { setNickname(v); setError(null); }} />
      <View style={{ gap: 8 }}>
        <Txt>{t('chooseAge')}</Txt>
        <Chips items={Array.from({ length: 10 }, (_, i) => ({ id: i + 1, label: toDigits(i + 1, uiLang) }))} value={age} onChange={setAge} />
      </View>
      <View style={{ gap: 8 }}>
        <Txt>{t('chooseAvatar')}</Txt>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {AVATARS.map((a) => (
            <Tap key={a} role="radio" label={a} selected={a === avatar} onPress={() => setAvatar(a)}
              style={{ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: a === avatar ? C.yellow : C.white, borderWidth: 3, borderColor: a === avatar ? C.purple : C.line }}>
              <Emoji size={30}>{a}</Emoji>
            </Tap>
          ))}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Txt>{t('chooseLearning')}</Txt>
        <Grid>{LANGS.map((l) => <LangCard key={l} lang={l} selected={l === learningLang} onPress={() => setLang(l)} />)}</Grid>
      </View>
      <Button title={child ? t('save') : t('start')} busy={busy} onPress={() => void submit()} />
    </View>
  );
}
