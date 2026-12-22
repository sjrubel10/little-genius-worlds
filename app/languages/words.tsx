import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useElapsed } from '../../src/components/learn';
import { Bar, Button, Card, Emoji, Grid, Screen, Tap, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { categories, words } from '../../src/content';
import { say } from '../../src/services/audio';
import { useApp, useLearningLang } from '../../src/stores/app';

/** Tap every picture to hear its name; the lesson is complete when all were heard. */
export default function Words() {
  const { t } = useTranslation();
  const { cat } = useLocalSearchParams<{ cat: string }>();
  const lang = useLearningLang();
  const uiLang = useApp((s) => s.uiLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const category = categories.includes(cat) ? cat : categories[0]!;
  const list = words.filter((w) => w.category === category);
  const [open, setOpen] = useState(list[0]!);
  const [seen, setSeen] = useState<string[]>([]);
  const paid = useRef(false);
  useEffect(() => {
    if (seen.length < list.length || paid.current) return;
    paid.current = true;
    void finish(`${lang}.vocabulary.${category}`, { score: 100, seconds: time.seconds() });
  }, [seen, list.length, finish, lang, category, time]);
  const tap = (w: (typeof list)[number]) => {
    setOpen(w);
    setSeen((s) => (s.includes(w.id) ? s : [...s, w.id]));
    void say(w.text[lang], lang);
  };
  return (
    <Screen title={t('vocabulary')}>
      <Bar value={seen.length / list.length} />
      <Card color={C.sky} style={{ alignItems: 'center', gap: 4 }}>
        <Emoji size={96}>{open.emoji}</Emoji>
        <Txt center size={36}>{open.text[lang]}</Txt>
        {uiLang !== lang ? <Txt body center color={C.soft}>{open.text[uiLang]}</Txt> : null}
        <Button icon="🔊" title={t('listen')} onPress={() => tap(open)} style={{ marginTop: 8 }} />
      </Card>
      <Grid min={94}>
        {list.map((w) => (
          <Tap key={w.id} label={w.text[lang]} selected={open === w} onPress={() => tap(w)}
            style={{ minHeight: 100, borderRadius: 22, backgroundColor: C.white, borderWidth: 3, borderColor: open === w ? C.purple : seen.includes(w.id) ? C.green : C.line, alignItems: 'center', justifyContent: 'center' }}>
            <Emoji size={42}>{w.emoji}</Emoji><Txt center size={15} lines={1}>{w.text[lang]}</Txt>
          </Tap>
        ))}
      </Grid>
    </Screen>
  );
}
