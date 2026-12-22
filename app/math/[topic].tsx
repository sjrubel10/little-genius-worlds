import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QuizLesson } from '../../src/components/learn';
import { Button, Card, Chips, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { MATH_TOPICS } from '../../src/content';
import { mathQuestions } from '../../src/core/questions';
import { levelForAge, seeded, toDigits } from '../../src/core/text';
import { useApp } from '../../src/stores/app';

export default function MathTopicScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ topic: string }>();
  const child = useApp((s) => s.child);
  const [practice, setPractice] = useState(false);
  const topic = MATH_TOPICS.find((m) => m.id === params.topic);
  if (!topic || !child) return <Redirect href="/math" />;
  return (
    <Screen title={t(topic.id)}>
      {topic.id === 'tables' && !practice ? <Tables onPractice={() => setPractice(true)} />
        : <QuizLesson lessonId={`math.${topic.id}`} make={(seed) => mathQuestions(topic.id, levelForAge(child.age), child.learningLang, seeded(seed))} />}
    </Screen>
  );
}

function Tables({ onPractice }: { onPractice(): void }) {
  const { t } = useTranslation();
  const lang = useApp((s) => s.child!.learningLang);
  const [n, setN] = useState(2);
  const d = (v: number) => toDigits(v, lang);
  return (
    <>
      <Chips items={Array.from({ length: 12 }, (_, i) => ({ id: i + 1, label: d(i + 1) }))} value={n} onChange={setN} />
      <Card color={C.mint} style={{ gap: 4 }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((k) => <Txt key={k} center size={25}>{`\u2066${d(n)} × ${d(k)} = ${d(n * k)}\u2069`}</Txt>)}
      </Card>
      <Button title={t('quiz')} icon="❓" onPress={onPractice} />
    </>
  );
}
