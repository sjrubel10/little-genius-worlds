import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useElapsed } from '../../src/components/learn';
import { Deck, DECK_COLORS, type DeckCard } from '../../src/components/Deck';
import { Bar, Button, Card, Chips, Emoji, Loading, Screen, Txt, useLoad } from '../../src/components/ui';
import { C, FONT } from '../../src/constants/theme';
import { alphabets, type LetterGroup } from '../../src/content';
import { progressId } from '../../src/core/rules';
import { arabicForms } from '../../src/core/text';
import { getRepo } from '../../src/database';
import { say, sayLetter } from '../../src/services/audio';
import { useApp } from '../../src/stores/app';
import { LANGS, type Child, type Lang, type Progress } from '../../src/types';

export default function Alphabet() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ lang: string; group?: string }>();
  const child = useApp((s) => s.child);
  const lang = LANGS.find((l) => l === params.lang);
  const [groupId, setGroupId] = useState(params.group);
  const group = lang ? alphabets[lang].find((g) => g.id === groupId) ?? alphabets[lang][0]! : null;
  const lessonId = `${lang}.alphabet.${group?.id}`;
  const saved = useLoad(async () => ({ lessonId, record: child ? (await getRepo().record('progress', progressId(child.id, lessonId))) as Progress | null : null }), [child?.id, lessonId]);
  if (!lang || !group || !child) return <Redirect href="/languages" />;
  return (
    <Screen title={t('alphabet')}>
      {alphabets[lang].length > 1 ? <Chips items={alphabets[lang].map((g) => ({ id: g.id, label: g.title }))} value={group.id} onChange={setGroupId} /> : null}
      {saved.data?.lessonId !== lessonId ? <Loading error={saved.error} retry={saved.reload} />
        : <Letters key={lessonId} lang={lang} group={group} child={child} lessonId={lessonId} from={saved.data.record?.lastPosition ?? 0}
          onEnd={() => { const list = alphabets[lang]; setGroupId(list[(list.indexOf(group) + 1) % list.length]!.id); }} />}
    </Screen>
  );
}

/** "A a", a big picture and the word, said slowly; then the next letter on its own, and the next group after the last letter. */
function Letters({ lang, group, lessonId, from, onEnd }: { lang: Lang; group: LetterGroup; child: Child; lessonId: string; from: number; onEnd(): void }) {
  const { t } = useTranslation();
  const uiLang = useApp((s) => s.uiLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const letters = group.letters;
  const [at, setAt] = useState(Math.min(from, letters.length - 1));
  const l = letters[at]!;
  const cards = useMemo<DeckCard[]>(() => letters.map((x, i) => {
    const pair = /^[A-Za-z]$/.test(x.char) ? `${x.char.toUpperCase()} ${x.char.toLowerCase()}` : x.char;
    return {
      key: x.char,
      label: x.char,
      speak: () => sayLetter(x.char, x.word, lang),
      ask: () => say(x.char, lang, 0.6),
      tile: <Txt center size={48} color={DECK_COLORS[i % DECK_COLORS.length]} style={{ fontFamily: FONT.body[lang], fontWeight: '700' }}>{x.char}</Txt>,
      face: (
        <>
          <Txt center size={110} color={C.white} style={{ fontFamily: FONT.body[lang], fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 3 } }}>{pair}</Txt>
          <View style={{ width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' }}>
            <Emoji size={124}>{x.emoji}</Emoji>
          </View>
          <Txt center size={42} color={C.white}>{x.word}</Txt>
          {uiLang !== lang && lang !== 'en' ? <Txt body center size={16} color={C.white}>{x.meaning}</Txt> : null}
        </>
      ),
    };
  }), [letters, lang, uiLang]);
  const show = (i: number) => {
    setAt(i);
    // Saved at every letter, so the place is kept even when the app is closed suddenly. This does not count as done.
    void finish(lessonId, { score: 0, seconds: time.seconds(), position: i, completed: false });
    time.restart();
  };
  const end = () => {
    void finish(lessonId, { score: 100, seconds: time.seconds(), position: 0 });
    time.restart();
    onEnd();
  };
  return (
    <View style={{ gap: 16 }}>
      <Bar value={(at + 1) / letters.length} />
      <Deck cards={cards} start={at} onShow={show} onEnd={end} />
      <Button kind="soft" icon="✍️" title={t('trace')} onPress={() => router.push({ pathname: '/writing/[mode]', params: { mode: 'letters', char: l.char } })} />
      {lang === 'ar' ? <Forms letter={l.char} /> : null}
    </View>
  );
}

function Forms({ letter }: { letter: string }) {
  const { t } = useTranslation();
  const f = arabicForms(letter);
  return (
    <Card style={{ gap: 10 }}>
      <Txt center>{t('letterForms')}</Txt>
      <View style={{ flexDirection: 'row', direction: 'rtl', justifyContent: 'space-around' }}>
        {([['formIsolated', f.isolated], ['formInitial', f.initial], ['formMedial', f.medial], ['formFinal', f.final]] as const).map(([k, v]) => (
          <View key={k} style={{ alignItems: 'center' }}>
            <Txt center size={40} style={{ fontFamily: FONT.body.ar }}>{v}</Txt><Txt body center size={13} color={C.soft}>{t(k)}</Txt>
          </View>
        ))}
      </View>
      {f.connects ? null : <Txt body center size={14} color={C.soft}>{t('notConnecting')}</Txt>}
      <Txt center size={17}>{t('joinLetters')}</Txt>
      <Txt center size={28} style={{ fontFamily: FONT.body.ar }}>{f.connects ? `${letter} + ا ← ${letter}ا` : `ب + ${letter} ← ب${letter}`}</Txt>
    </Card>
  );
}
