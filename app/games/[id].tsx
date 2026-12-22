import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { newSeed, QuestionRunner, Result, useElapsed } from '../../src/components/learn';
import { Bouncy, Button, Card, Emoji, Screen, Txt } from '../../src/components/ui';
import { C } from '../../src/constants/theme';
import { choiceRounds, gameById, type GameId } from '../../src/core/games';
import { levelForAge, seeded } from '../../src/core/text';
import { CatchGame, DifferenceGame, MemoryGame, OrderGame, SpellGame, type GameProps } from '../../src/features/games/engines';
import { useApp } from '../../src/stores/app';

export default function GameScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const child = useApp((s) => s.child);
  const finish = useApp((s) => s.finishGame);
  const time = useElapsed();
  const game = gameById(id);
  const [state, setState] = useState<{ seed: number | null; score: number | null }>({ seed: null, score: null });
  if (!game || !child) return <Redirect href="/games" />;

  const level = levelForAge(child.age);
  const start = () => { time.restart(); setState({ seed: newSeed(), score: null }); };
  const p: GameProps = {
    level, lang: child.learningLang, seed: state.seed ?? 0,
    onDone: (score) => {
      // Saved first: a result the child has seen must not be lost when the app closes.
      finish(game.id, level, score, time.seconds()).catch((e) => console.warn(e)).finally(() => setState((s) => ({ ...s, score })));
    },
  };
  let view;
  if (state.score !== null) view = <Result score={state.score} onAgain={start} />;
  else if (state.seed === null) {
    view = (
      <Card color={game.color} style={{ alignItems: 'center', gap: 16, paddingVertical: 36 }}>
        <Bouncy><View style={{ width: 170, height: 170, borderRadius: 85, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><Emoji size={96}>{game.emoji}</Emoji></View></Bouncy>
        <Txt center size={24}>{t(`i_${game.id}`)}</Txt>
        <Button icon="▶️" title={t('start')} onPress={start} style={{ alignSelf: 'stretch' }} />
      </Card>
    );
  } else {
    switch (game.engine) {
      case 'choice': view = <ChoiceGame key={state.seed} id={game.id} {...p} />; break;
      case 'spell': view = <SpellGame key={state.seed} id={game.id} {...p} />; break;
      case 'order': view = <OrderGame key={state.seed} id={game.id} {...p} />; break;
      case 'memory': view = <MemoryGame key={state.seed} {...p} />; break;
      case 'difference': view = <DifferenceGame key={state.seed} {...p} />; break;
      case 'catch': view = <CatchGame key={state.seed} {...p} />; break;
    }
  }
  return <Screen title={t(`g_${game.id}`)}>{view}</Screen>;
}

function ChoiceGame({ id, level, lang, seed, onDone }: GameProps & { id: GameId }) {
  const questions = useMemo(() => choiceRounds(id, level, lang, seeded(seed)), [id, level, lang, seed]);
  return <QuestionRunner questions={questions} onDone={onDone} />;
}
