import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { Heart } from '../../src/components/Heart';
import { QuestionRunner, Result, useElapsed } from '../../src/components/learn';
import { Mascot } from '../../src/components/Mascot';
import { Button, Card, Emoji, IconButton, Screen, Txt } from '../../src/components/ui';
import { C, LANG_INFO } from '../../src/constants/theme';
import { allStories } from '../../src/content';
import { hush, say } from '../../src/services/audio';
import { useApp, useLearningLang } from '../../src/stores/app';

type Step = { kind: 'page'; at: number } | { kind: 'moral' } | { kind: 'questions' } | { kind: 'result'; score: number };

export default function StoryScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLearningLang();
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const story = allStories().find((s) => s.id === id);
  const [trail, setTrail] = useState<number[]>([0]);
  const [step, setStep] = useState<Step>({ kind: 'page', at: 0 });
  useEffect(() => {
    if (!story) return;
    if (step.kind === 'page') void say(story.pages[step.at]!.text[lang], lang);
    else if (step.kind === 'moral') void say(story.moral[lang], lang);
    return hush;
  }, [step, story, lang]);
  if (!story) return <Redirect href="/stories" />;

  const open = (at: number) => { setTrail([...trail, at]); setStep({ kind: 'page', at }); };
  const back = () => { const before = trail.slice(0, -1); setTrail(before); setStep({ kind: 'page', at: before.at(-1)! }); };
  const complete = (score: number) => {
    setStep({ kind: 'result', score });
    void finish(`story.${story.id}`, { score, seconds: time.seconds() });
  };

  let view;
  if (step.kind === 'page') {
    const p = story.pages[step.at]!;
    const next = p.next ?? step.at + 1;
    view = (
      <>
        <View style={{ height: 230, borderRadius: 30, overflow: 'hidden', backgroundColor: p.sky, justifyContent: 'flex-end' }}>
          <Svg width="100%" height="100%" viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" style={{ position: 'absolute' }}>
            <Ellipse cx="80" cy="50" rx="40" ry="14" fill="#fff" opacity="0.8" /><Ellipse cx="310" cy="38" rx="34" ry="12" fill="#fff" opacity="0.8" />
            <Path d="M0 176 Q110 138 210 172 T400 160 V230 H0 Z" fill="#9AD59A" />
          </Svg>
          <View style={{ flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-end', paddingBottom: 26 }}>
            {p.scene.map((e, i) => <Emoji key={i} size={p.scene.length > 3 ? 54 : 72} style={{ marginBottom: (i % 2) * 14 }}>{e}</Emoji>)}
          </View>
        </View>
        <Card style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Txt body size={22} style={{ flex: 1 }}>{p.text[lang]}</Txt>
          <IconButton icon="🔊" label={t('listen')} onPress={() => void say(p.text[lang], lang)} />
        </Card>
        {p.choices
          ? p.choices.map((c) => <Button key={c.goto} icon={c.emoji} title={c.label[lang]} onPress={() => open(c.goto)} />)
          : <Button title={t('next')} onPress={() => (next < story.pages.length ? open(next) : setStep({ kind: 'moral' }))} />}
        {trail.length > 1 ? <Button kind="soft" title={t('back')} onPress={back} /> : null}
      </>
    );
  } else if (step.kind === 'moral') {
    view = (
      <Card color={C.mint} style={{ alignItems: 'center', gap: 14 }}>
        <Mascot id={LANG_INFO[lang].mascot} state="happy" size={130} />
        <Txt center size={18} color={C.soft}>{t('moral')}</Txt>
        <Txt center size={26}>{story.moral[lang]}</Txt>
        <Button title={t('quiz')} icon="❓" onPress={() => (story.questions.length ? setStep({ kind: 'questions' }) : complete(100))} style={{ alignSelf: 'stretch' }} />
      </Card>
    );
  } else if (step.kind === 'questions') {
    view = (
      <QuestionRunner onDone={complete} questions={story.questions.map((q) => ({
        prompt: { text: q.q[lang] }, speech: q.q[lang], options: q.o.map((o) => (/\p{L}/u.test(o) ? { text: o } : { emoji: o })), answer: q.a,
      }))} />
    );
  } else {
    view = <Result score={step.score} onAgain={() => { time.restart(); setTrail([0]); setStep({ kind: 'page', at: 0 }); }} />;
  }
  return <Screen title={story.title[lang]} right={<Heart contentId={`story.${story.id}`} />}>{view}</Screen>;
}
