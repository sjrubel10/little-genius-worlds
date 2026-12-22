import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Mascot, MASCOT_NAME } from '../../src/components/Mascot';
import { Card, Grid, Screen, Tile, Txt, useLoad } from '../../src/components/ui';
import { C, LANG_INFO, TILE_COLORS } from '../../src/constants/theme';
import { alphabets, categories, colors, words } from '../../src/content';
import { getRepo } from '../../src/database';
import { useApp } from '../../src/stores/app';
import { LANGS } from '../../src/types';

const CATEGORY_EMOJI: Record<string, string> = Object.fromEntries(categories.map((c) => [c, words.find((w) => w.category === c)!.emoji]));

/** Bengali, English, Arabic and Hindi schools: one screen, content decided by the language and the child's age. */
export default function School() {
  const { t } = useTranslation();
  const { code } = useLocalSearchParams<{ code: string }>();
  const child = useApp((s) => s.child);
  const stars = useApp((s) => s.stars);
  const lang = LANGS.find((l) => l === code);
  const done = useLoad(async () => new Set((child ? await getRepo().progress(child.id) : []).filter((p) => p.status === 'completed').map((p) => p.lessonId)), [child?.id, stars]);
  if (!lang || !child) return <Redirect href="/languages" />;
  const info = LANG_INFO[lang];
  const tiles: { id: string; from: number; emoji: string; title: string; note?: string; href: Href }[] = [
    ...alphabets[lang].map((g) => ({ id: `alphabet.${g.id}`, from: 3, emoji: g.letters[0]!.char, title: g.title, note: g.letters.slice(0, 3).map((x) => x.char).join(' '), href: { pathname: '/alphabet/[lang]', params: { lang, group: g.id } } as Href })),
    ...categories.map((c) => ({ id: `vocabulary.${c}`, from: 1, emoji: CATEGORY_EMOJI[c]!, title: t(`cat_${c}`), note: words.filter((w) => w.category === c).slice(0, 2).map((w) => w.text[lang]).join(', '), href: { pathname: '/languages/words', params: { cat: c } } as Href })),
    { id: 'colors', from: 1, emoji: '🎨', title: t('colors'), note: colors.slice(0, 3).map((c) => c.name[lang]).join(', '), href: '/languages/colors' },
    { id: 'listening', from: 3, emoji: '👂', title: t('listening'), href: '/languages/quiz?kind=listening' },
    { id: 'quiz', from: 3, emoji: '❓', title: t('quiz'), href: '/languages/quiz?kind=quiz' },
    { id: 'sentences', from: 5, emoji: '💬', title: t('sentenceBuilder'), href: '/languages/sentences' },
    { id: 'grammar', from: 7, emoji: '📘', title: t('grammar'), href: '/languages/quiz?kind=grammar' },
    { id: 'knowledge', from: 7, emoji: '🌍', title: t('knowledge'), href: '/languages/quiz?kind=knowledge' },
    { id: 'composition', from: 9, emoji: '📝', title: t('composition'), href: '/languages/composition' },
    { id: 'writing.letters', from: 3, emoji: '✍️', title: t('writing'), href: '/writing' },
    { id: 'poems', from: 1, emoji: '🎵', title: t('poems'), href: '/poems' },
  ];
  return (
    <Screen title={info.native}>
      <Card color={info.color} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
        <Mascot id={info.mascot} state="talking" size={100} />
        <View style={{ flex: 1 }}><Txt size={22}>{MASCOT_NAME[info.mascot]}</Txt><Txt body size={16} color={C.ink}>{t('readyToLearn')}</Txt></View>
      </Card>
      <Grid>
        {tiles.filter((x) => child.age >= x.from).map((x, i) => (
          <Tile key={x.id} emoji={x.emoji} title={x.title} note={x.note} color={TILE_COLORS[i % TILE_COLORS.length]!} done={done.data?.has(`${lang}.${x.id}`)} onPress={() => router.push(x.href)} />
        ))}
      </Grid>
    </Screen>
  );
}
