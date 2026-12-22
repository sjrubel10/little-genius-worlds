import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useElapsed } from '../../src/components/learn';
import { Bar, Button, Card, Chips, Emoji, IconButton, Loading, Screen, Tap, Txt, useLoad } from '../../src/components/ui';
import { C, FONT, LANG_INFO } from '../../src/constants/theme';
import { alphabets, type LetterGroup } from '../../src/content';
import { progressId } from '../../src/core/rules';
import { arabicForms, isRtl } from '../../src/core/text';
import { getRepo } from '../../src/database';
import { play, say } from '../../src/services/audio';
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
        : <Letters key={lessonId} lang={lang} group={group} child={child} lessonId={lessonId} from={saved.data.record?.lastPosition ?? 0} />}
    </Screen>
  );
}

function Letters({ lang, group, lessonId, from }: { lang: Lang; group: LetterGroup; child: Child; lessonId: string; from: number }) {
  const { t } = useTranslation();
  const uiLang = useApp((s) => s.uiLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const letters = group.letters;
  const [at, setAt] = useState(Math.min(from, letters.length - 1));
  const l = letters[at]!;
  const show = (i: number) => {
    setAt(i);
    // Saved at every letter, so the place is kept even when the app is closed suddenly. This does not count as done.
    void finish(lessonId, { score: 0, seconds: time.seconds(), position: i, completed: false });
    time.restart();
    void say(`${letters[i]!.char}. ${letters[i]!.word}`, lang);
  };
  const next = () => {
    if (at + 1 < letters.length) return show(at + 1);
    void finish(lessonId, { score: 100, seconds: time.seconds(), position: 0 });
    time.restart();
    setAt(0);
  };
  const rtl = isRtl(uiLang);
  return (
    <View style={{ gap: 16 }}>
      <Bar value={(at + 1) / letters.length} />
      <Card color={LANG_INFO[lang].color} style={{ alignItems: 'center', gap: 2 }}>
        <Tap label={l.char} silent onPress={() => { play('pop'); void say(l.char, lang); }}>
          <Txt center size={104} color={LANG_INFO[lang].deep} style={{ fontFamily: FONT.body[lang], fontWeight: '700' }}>{l.char}</Txt>
        </Tap>
        <Txt body center size={15} color={C.soft}>{l.sound}</Txt>
        <Emoji size={78}>{l.emoji}</Emoji>
        <Txt center size={30}>{l.word}</Txt>
        {uiLang !== lang && lang !== 'en' ? <Txt body center size={15} color={C.soft}>{l.meaning}</Txt> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center' }}>
        <IconButton icon={rtl ? '▶️' : '◀️'} label={t('back')} disabled={at === 0} onPress={() => show(at - 1)} />
        <Button icon="🔊" title={t('listen')} onPress={() => void say(`${l.char}. ${l.word}`, lang)} style={{ flex: 1 }} />
        <IconButton icon={at + 1 === letters.length ? '✅' : rtl ? '◀️' : '▶️'} label={at + 1 === letters.length ? t('done') : t('next')} onPress={next} />
      </View>
      <Button kind="soft" icon="✍️" title={t('trace')} onPress={() => router.push({ pathname: '/writing/[mode]', params: { mode: 'letters', char: l.char } })} />
      {lang === 'ar' ? <Forms letter={l.char} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
        {letters.map((x, i) => (
          <Tap key={x.char} silent label={x.char} selected={i === at} onPress={() => show(i)}
            style={{ width: 58, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: i === at ? C.purple : C.white, borderWidth: 2, borderColor: C.line }}>
            <Txt center size={25} color={i === at ? C.white : C.ink}>{x.char}</Txt>
          </Tap>
        ))}
      </ScrollView>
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
