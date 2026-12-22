import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { useElapsed } from '../../src/components/learn';
import { Button, Card, Chips, Screen, Txt, useLoad } from '../../src/components/ui';
import { C, FONT } from '../../src/constants/theme';
import { compositions } from '../../src/content';
import { isRtl } from '../../src/core/text';
import { getRepo } from '../../src/database';
import { useApp } from '../../src/stores/app';

const MIN = 40;

/** Free writing with guiding questions. Text stays on the device; it is not graded automatically. */
export default function Composition() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const [id, setId] = useState(compositions[0]!.id);
  if (!child) return null;
  const lang = child.learningLang;
  return (
    <Screen title={t('composition')}>
      <Chips items={compositions.map((c) => ({ id: c.id, label: c.title[lang] }))} value={id} onChange={setId} />
      <Editor key={`${id}.${lang}`} id={id} childId={child.id} />
    </Screen>
  );
}

function Editor({ id, childId }: { id: string; childId: string }) {
  const { t } = useTranslation();
  const lang = useApp((s) => s.child!.learningLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const topic = compositions.find((c) => c.id === id)!;
  const key = `composition.${lang}.${id}`;
  const saved = useLoad(() => getRepo().setting(key, childId), [key]);
  const [text, setText] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const value = text ?? saved.data ?? '';
  const save = async () => {
    await getRepo().setSetting(key, value, childId);
    setOk(true);
    // Credit for finishing a real piece of writing, not for its quality.
    if (value.trim().length >= MIN) await finish(`${lang}.composition.${id}`, { score: 100, seconds: time.seconds() });
  };
  return (
    <View style={{ gap: 14 }}>
      <Card color={C.mint} style={{ gap: 6 }}>
        <Txt body size={15}>{t('compositionHint')}</Txt>
        {topic.hints[lang].map((h) => <Txt key={h} size={17}>{`• ${h}`}</Txt>)}
      </Card>
      <TextInput multiline value={value} onChangeText={(v) => { setText(v); setOk(false); }} maxLength={3000} accessibilityLabel={topic.title[lang]} textAlignVertical="top"
        style={{ minHeight: 240, backgroundColor: C.white, borderRadius: 20, borderWidth: 2, borderColor: C.line, padding: 16, fontSize: 20, lineHeight: 34, color: C.ink, fontFamily: FONT.body[lang], writingDirection: isRtl(lang) ? 'rtl' : 'ltr', textAlign: isRtl(lang) ? 'right' : 'left' }} />
      <Button title={ok ? `✓ ${t('save')}` : t('save')} disabled={!value.trim() || ok} onPress={() => void save()} />
    </View>
  );
}
