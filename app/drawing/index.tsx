import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ArtPreview, useStrokes, Workspace } from '../../src/components/board/Workspace';
import { useElapsed } from '../../src/components/learn';
import { Button, Card, Confirm, Emoji, Grid, IconButton, Loading, Message, Screen, Tap, Txt, useLoad } from '../../src/components/ui';
import { C, R } from '../../src/constants/theme';
import templates from '../../src/content/coloring.json';
import { getRepo } from '../../src/database';
import { play } from '../../src/services/audio';
import { useApp } from '../../src/stores/app';

const outlineOf = (id: string | null) => templates.find((x) => x.id === id)?.paths;

export default function DrawingStudio() {
  const { t } = useTranslation();
  const [view, setView] = useState<'draw' | 'gallery'>('draw');
  const [template, setTemplate] = useState<string | null>(null);
  return (
    <Screen title={view === 'draw' ? t('drawing') : t('myArt')}
      right={<IconButton size={48} icon={view === 'draw' ? '🖼️' : '🎨'} label={view === 'draw' ? t('myArt') : t('drawing')} onPress={() => setView(view === 'draw' ? 'gallery' : 'draw')} />}>
      {view === 'gallery' ? <Gallery /> : (
        <>
          <View accessibilityLabel={t('coloringPages')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {[{ id: null, emoji: '📄' }, ...templates].map((x) => (
              <Tap key={x.id ?? 'blank'} role="radio" selected={template === x.id} label={x.id ? `${t('coloringPages')} ${x.emoji}` : t('blankPage')} onPress={() => setTemplate(x.id)}
                style={{ width: 50, height: 50, borderRadius: R.s, borderWidth: 3, borderColor: template === x.id ? C.purple : C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
                <Emoji size={24}>{x.emoji}</Emoji>
              </Tap>
            ))}
          </View>
          <Studio key={template ?? 'blank'} template={template} />
        </>
      )}
    </Screen>
  );
}

function Studio({ template }: { template: string | null }) {
  const { t } = useTranslation();
  const child = useApp((s) => s.child);
  const finish = useApp((s) => s.finishLesson);
  const time = useElapsed();
  const history = useStrokes();
  const [saved, setSaved] = useState<unknown>(null);
  if (!child) return null;
  const isSaved = saved === history.strokes;
  const save = async () => {
    await getRepo().saveArt(child.id, 'drawing', template, history.strokes);
    setSaved(history.strokes);
    play('correct');
    await finish('drawing', { score: 100, seconds: time.seconds() });
    time.restart();
  };
  return (
    <>
      <Workspace history={history} palette pen={7} outline={outlineOf(template)} label={t('drawing')} />
      <Button icon={isSaved ? '✓' : '💾'} title={isSaved ? t('artSaved') : t('save')} disabled={!history.canUndo || isSaved} onPress={() => void save()} />
    </>
  );
}

const PAGE = 12;
function Gallery() {
  const { t } = useTranslation();
  const id = useApp((s) => s.child?.id);
  const [count, setCount] = useState(PAGE);
  const [remove, setRemove] = useState<string | null>(null);
  const art = useLoad(async () => (id ? getRepo().artworks(id, count + 1) : []), [id, count]);
  if (!art.data) return <Loading error={art.error} retry={art.reload} />;
  if (!art.data.length) return <Message text={t('empty')} />;
  return (
    <>
      <Grid>
        {art.data.slice(0, count).map((a) => (
          <Card key={a.id} style={{ alignItems: 'center', padding: 8 }}>
            <ArtPreview strokes={a.strokes} outline={outlineOf(a.template)} size={130} />
            <Tap label={t('delete')} onPress={() => setRemove(a.id)} style={{ alignItems: 'center', justifyContent: 'center' }}><Txt size={18}>🗑️</Txt></Tap>
          </Card>
        ))}
      </Grid>
      {art.data.length > count ? <Button kind="soft" title={t('next')} onPress={() => setCount(count + PAGE)} /> : null}
      <Confirm visible={remove !== null} title={t('delete')} body={t('myArt')} onNo={() => setRemove(null)}
        onYes={() => void getRepo().deleteArt(remove!).then(() => { setRemove(null); art.reload(); })} />
    </>
  );
}
