import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { newSeed, Result, useElapsed } from '../../src/components/learn';
import { Mascot } from '../../src/components/Mascot';
import { Bar, Button, Card, Screen, Tap, Txt } from '../../src/components/ui';
import { C, LANG_INFO } from '../../src/constants/theme';
import { sentences } from '../../src/content';
import { scoreOf } from '../../src/core/games';
import { isRtl, levelForAge, seeded, shuffle } from '../../src/core/text';
import { play, say } from '../../src/services/audio';
import { useApp } from '../../src/stores/app';

/** Tap the words in the right order. */
export default function SentenceBuilder() {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const uiLang = useApp((s) => s.uiLang);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const [seed, setSeed] = useState(newSeed);
  const [at, setAt] = useState(0);
  const [used, setUsed] = useState<number[]>([]);
  const [miss, setMiss] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  if (!child) return null;
  const lang = child.learningLang;
  const list = sentences[lang].filter((s) => s.level <= Math.max(3, levelForAge(child.age)));
  const s = list[at]!;
  const parts = s.text.split(' ');
  const order = shuffle(parts.map((_, i) => i), seeded(seed + at));
  const full = used.length === parts.length;

  const tap = (i: number) => {
    if (parts[i] !== parts[used.length]) { play('retry'); setMiss(miss + 1); return; }
    const next = [...used, i];
    setUsed(next);
    play(next.length === parts.length ? 'correct' : 'pop');
    if (next.length === parts.length) void say(s.text, lang);
  };
  const next = () => {
    setUsed([]);
    if (at + 1 < list.length) return setAt(at + 1);
    const total = scoreOf(list.reduce((n, x) => n + x.text.split(' ').length, 0), miss);
    setScore(total);
    void finish(`${lang}.sentences`, { score: total, seconds: time.seconds() });
  };
  if (score !== null)
    return <Screen title={t('sentenceBuilder')}><Result score={score} onAgain={() => { setSeed(newSeed()); setAt(0); setMiss(0); setScore(null); time.restart(); }} /></Screen>;
  const dir = { direction: isRtl(lang) ? 'rtl' as const : 'ltr' as const };
  return (
    <Screen title={t('sentenceBuilder')}>
      <Bar value={at / list.length} />
      <Card color={LANG_INFO[lang].color} style={{ alignItems: 'center', gap: 8 }}>
        <Mascot id={LANG_INFO[lang].mascot} state={full ? 'celebrating' : 'thinking'} size={96} />
        {lang !== 'en' && uiLang === 'en' ? <Txt body center size={16}>{s.en}</Txt> : null}
        <Button kind="soft" icon="🔊" title={t('listen')} onPress={() => void say(s.text, lang)} />
      </Card>
      <Card style={[{ minHeight: 96, flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', alignItems: 'center' }, dir]}>
        {used.map((i) => <Txt key={i} size={26} color={C.green}>{parts[i]}</Txt>)}
        {full ? null : <Txt size={26} color={C.soft}>…</Txt>}
      </Card>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }, dir]}>
        {order.map((i) => (
          <Tap key={i} silent label={parts[i]!} disabled={used.includes(i)} onPress={() => tap(i)} style={{ paddingHorizontal: 20, minHeight: 60, borderRadius: 20, backgroundColor: C.yellow, justifyContent: 'center' }}>
            <Txt center size={24}>{parts[i]}</Txt>
          </Tap>
        ))}
      </View>
      {full ? <Button title={t('next')} onPress={next} /> : null}
    </Screen>
  );
}
