import { useTranslation } from 'react-i18next';
import { getRepo } from '../database';
import { useApp } from '../stores/app';
import { IconButton, useLoad } from './ui';

export function Heart({ contentId }: { contentId: string }) {
  const { t } = useTranslation();
  const id = useApp((s) => s.child?.id);
  const fav = useLoad(async () => (id ? (await getRepo().favorites(id)).includes(contentId) : false), [id, contentId]);
  if (!id) return null;
  return (
    <IconButton size={48} icon={fav.data ? '❤️' : '🤍'} label={t('favorite')} selected={!!fav.data}
      onPress={() => void getRepo().setFavorite(id, contentId, !fav.data).then(fav.reload)} />
  );
}
