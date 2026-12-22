import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Deck, type DeckCard } from '../../src/components/Deck';
import { useElapsed } from '../../src/components/learn';
import { Bar, Chips, Emoji, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { categories, words } from '../../src/content';
import { say } from '../../src/services/audio';
import { useApp, useLearningLang } from '../../src/stores/app';

/**
 * Big pictures with their names, said slowly one after another. After the last picture the lesson counts as done
 * and the next group (fruits → vegetables → birds …) starts, so learning keeps going.
 */
export default function Words() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ cat: string }>();
  const lang = useLearningLang();
  const uiLang = useApp((s) => s.uiLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const [category, setCategory] = useState(categories.includes(params.cat) ? params.cat : categories[0]!);
  const list = useMemo(() => words.filter((w) => w.category === category), [category]);
  const [at, setAt] = useState(0);
  const cards = useMemo<DeckCard[]>(() => list.map((w) => ({
    key: w.id,
    label: w.text[lang],
    speak: () => say(w.text[lang], lang, 0.7),
    ask: () => say(w.text[lang], lang, 0.7),
    pick: <Emoji photo={w.photo} size={64}>{w.emoji}</Emoji>,
    tile: <View style={{ alignItems: 'center' }}><Emoji photo={w.photo} size={50}>{w.emoji}</Emoji><Txt center size={15} lines={1}>{w.text[lang]}</Txt></View>,
    face: (
      <>
        <View style={{ width: 210, height: 210, borderRadius: 105, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' }}>
          <Emoji photo={w.photo} size={148}>{w.emoji}</Emoji>
        </View>
        <Txt center size={46} color={C.white}>{w.text[lang]}</Txt>
        {uiLang !== lang ? <Txt body center size={18} color={C.white}>{w.text[uiLang]}</Txt> : null}
      </>
    ),
  })), [list, lang, uiLang]);
  const end = () => {
    void finish(`${lang}.vocabulary.${category}`, { score: 100, seconds: time.seconds() });
    time.restart();
    setAt(0);
    setCategory(categories[(categories.indexOf(category) + 1) % categories.length]!);
  };
  return (
    <Screen title={t(`cat_${category}`)}>
      <Chips items={categories.map((c) => ({ id: c, label: t(`cat_${c}`) }))} value={category} onChange={(c) => { setAt(0); setCategory(c); }} />
      <Bar value={(at + 1) / list.length} />
      <Deck key={category} cards={cards} onShow={setAt} onEnd={end} />
    </Screen>
  );
}
