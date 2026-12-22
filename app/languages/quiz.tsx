import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { QuizLesson } from '../../src/components/learn';
import { Screen } from '../../src/components/ui';
import { grammarQuiz, knowledgeQuiz, letterQuiz, soundDetective } from '../../src/core/questions';
import { levelForAge, seeded } from '../../src/core/text';
import { useApp } from '../../src/stores/app';

const KINDS = ['listening', 'quiz', 'grammar', 'knowledge'] as const;

export default function LanguageQuiz() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ kind: string }>();
  const child = useApp((s) => s.child);
  if (!child) return null;
  const kind = KINDS.find((k) => k === params.kind) ?? 'quiz';
  const lang = child.learningLang;
  const level = levelForAge(child.age);
  const make = (seed: number) => {
    const rng = seeded(seed);
    if (kind === 'listening') return soundDetective(level, lang, rng, 8);
    if (kind === 'grammar') return grammarQuiz(Math.max(7, child.age), lang, rng);
    if (kind === 'knowledge') return knowledgeQuiz(Math.max(7, child.age), lang, rng);
    return letterQuiz(level, lang, rng, 8);
  };
  return <Screen title={t(kind)}><QuizLesson key={`${kind}${lang}`} lessonId={`${lang}.${kind}`} make={make} /></Screen>;
}
