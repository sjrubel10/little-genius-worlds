import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Deck, type DeckCard } from '../../src/components/Deck';
import { useElapsed } from '../../src/components/learn';
import { Bar, Emoji, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { colors } from '../../src/content';
import { say } from '../../src/services/audio';
import { useApp, useLearningLang } from '../../src/stores/app';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Text that stays readable on the colour itself. */
const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? C.ink : C.white;
};

/** Every colour, shown big and next to real things of that colour, so "red" is remembered with an apple and a tomato. */
export default function Colors() {
  const { t } = useTranslation();
  const lang = useLearningLang();
  const uiLang = useApp((s) => s.uiLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const [at, setAt] = useState(0);
  const cards = useMemo<DeckCard[]>(() => colors.map((c) => ({
    key: c.id,
    label: c.name[lang],
    // The colour, a breath, then each thing: "red … apple … tomato … strawberry".
    speak: async () => {
      if (!(await say(c.name[lang], lang, 0.65))) return false;
      for (const x of c.things) {
        await wait(450);
        if (!(await say(x.name[lang], lang, 0.75))) return false;
      }
      return true;
    },
    ask: () => say(c.name[lang], lang, 0.65),
    tile: <View accessible={false} style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: c.hex, borderWidth: 3, borderColor: C.line }} />,
    face: (
      <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: c.hex, borderWidth: 8, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
          <Txt center size={40} color={inkOn(c.hex)}>{c.name[lang]}</Txt>
        </View>
        {uiLang !== lang ? <Txt body center size={18} color={C.soft}>{c.name[uiLang]}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
          {c.things.map((x) => (
            <View key={x.emoji} style={{ width: 98, borderRadius: 22, backgroundColor: C.white, alignItems: 'center', paddingVertical: 8, borderWidth: 2, borderBottomWidth: 6, borderColor: c.hex }}>
              <Emoji size={56}>{x.emoji}</Emoji>
              <Txt center size={15} lines={1}>{x.name[lang]}</Txt>
            </View>
          ))}
        </View>
      </View>
    ),
  })), [lang, uiLang]);
  return (
    <Screen title={t('colors')}>
      <Txt center size={18} color={C.soft}>{t('colorThings')}</Txt>
      <Bar value={(at + 1) / colors.length} />
      <Deck cards={cards} columns={4} background={C.lilac} onShow={setAt} onEnd={() => {
        void finish(`${lang}.colors`, { score: 100, seconds: time.seconds() });
        time.restart();
      }} />
    </Screen>
  );
}
