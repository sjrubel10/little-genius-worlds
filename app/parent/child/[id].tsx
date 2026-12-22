import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ArtPreview } from '../../../src/components/board/Workspace';
import { ChildForm } from '../../../src/components/ChildForm';
import { Bar, Button, Card, Chips, Confirm, Grid, Loading, Screen, Txt, useLoad } from '../../../src/components/ui';
import { C, LANG_INFO } from '../../../src/constants/theme';
import { toDigits } from '../../../src/core/text';
import { getRepo } from '../../../src/database';
import { useApp } from '../../../src/stores/app';

const LIMITS = [0, 15, 30, 45, 60, 90, 120];
const TYPE_KEY: Record<string, string> = {
  alphabet: 'alphabet', numbers: 'numbers', vocabulary: 'vocabulary', sentence: 'sentences', listening: 'listening', quiz: 'quiz',
  math: 'math', writing: 'writing', poem: 'poems', story: 'stories', drawing: 'drawing', composition: 'composition',
};

export default function ChildReport() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const child = useApp((s) => s.children.find((c) => c.id === id));
  const uiLang = useApp((s) => s.uiLang);
  const refresh = useApp((s) => s.refresh);
  const removeChild = useApp((s) => s.removeChild);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const data = useLoad(async () => {
    const repo = getRepo();
    const [report, limit, art] = [await repo.report(id), Number((await repo.setting('limit', id)) ?? 0), await repo.artworks(id, 30)];
    return { report, limit, writing: art.filter((a) => a.kind === 'writing').slice(0, 6) };
  }, [id]);
  if (!child) return <Redirect href="/parent" />;
  if (editing) return <Screen title={t('edit')}><ChildForm child={child} onSaved={() => setEditing(false)} /></Screen>;

  const d = (v: number | string) => toDigits(v, uiLang);
  const min = (s: number) => t('minutes', { n: d(Math.round(s / 60)) });
  const setLimit = async (v: number) => { await getRepo().setSetting('limit', String(v), id); await refresh(); data.reload(); };
  const r = data.data?.report;
  const quiz = r?.byType.filter((x) => ['quiz', 'listening', 'math'].includes(x.type)) ?? [];
  const writing = r?.byType.find((x) => x.type === 'writing');
  const none = <Txt body size={15} color={C.soft}>{t('noData')}</Txt>;
  return (
    <Screen title={`${child.avatar} ${child.nickname}`}>
      {!r || !data.data ? <Loading error={data.error} retry={data.reload} /> : (
        <>
          <Grid min={140}>
            {[[t('lessonsDone'), d(r.completed)], [t('averageScore'), r.averageScore === null ? '–' : `${d(r.averageScore)}%`], [t('timeToday'), min(r.todaySeconds)], [t('timeWeek'), min(r.weekSeconds)]].map(([k, v]) => (
              <Card key={k} color={C.sky} style={{ minHeight: 96 }}><Txt body size={14} color={C.soft}>{k}</Txt><Txt size={25}>{v}</Txt></Card>
            ))}
          </Grid>
          <Section title={t('screenTime')}>
            <Chips items={LIMITS.map((v) => ({ id: v, label: v ? t('minutes', { n: d(v) }) : t('noLimit') }))} value={data.data.limit} onChange={(v) => void setLimit(v)} />
            {data.data.limit > 0 ? <Button kind="soft" title={t('allowMore')} onPress={() => void getRepo().addBonus(id, 15).then(refresh)} /> : null}
          </Section>
          <Section title={t('languageProgress')}>
            {r.languages.map((l) => (
              <View key={l.lang} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt size={16}>{LANG_INFO[l.lang].native}</Txt><Txt body size={15}>{d(`${l.done}/${l.total}`)}</Txt></View>
                <Bar value={l.done / l.total} />
              </View>
            ))}
          </Section>
          <Section title={t('report')}>{r.byType.length ? r.byType.map((x) => <Row key={x.type} name={t(TYPE_KEY[x.type] ?? x.type)} value={d(x.done)} />) : none}</Section>
          <Section title={t('quizResults')}>{quiz.length ? quiz.map((x) => <Row key={x.type} name={t(TYPE_KEY[x.type]!)} value={`${d(x.score)}%`} />) : none}</Section>
          <Section title={t('writingReport')}>
            {writing ? <Row name={t('averageScore')} value={`${d(writing.score)}%`} /> : none}
            {data.data.writing.length ? <Grid min={90}>{data.data.writing.map((a) => <View key={a.id} style={{ backgroundColor: C.bg, borderRadius: 14, alignItems: 'center' }}><ArtPreview strokes={a.strokes} size={90} /></View>)}</Grid> : null}
          </Section>
          <Section title={t('gameResults')}>{r.games.length ? r.games.map((g) => <Row key={g.gameId} name={t(`g_${g.gameId}`)} value={`${d(g.plays)}×  ${d(g.best)}%`} />) : none}</Section>
        </>
      )}
      <Button kind="soft" icon="✏️" title={t('edit')} onPress={() => setEditing(true)} />
      <Button kind="danger" title={t('delete')} onPress={() => setAsking(true)} />
      <Confirm visible={asking} title={child.nickname} body={t('deleteChildConfirm', { name: child.nickname })} onNo={() => setAsking(false)}
        onYes={() => { setAsking(false); void removeChild(id).then(() => router.replace('/parent')); }} />
    </Screen>
  );
}
const Section = ({ title, children }: { title: string; children: ReactNode }) => <Card style={{ gap: 10 }}><Txt heading size={19}>{title}</Txt>{children}</Card>;
const Row = ({ name, value }: { name: string; value: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><Txt body size={16} style={{ flex: 1 }}>{name}</Txt><Txt size={16}>{value}</Txt></View>
);
