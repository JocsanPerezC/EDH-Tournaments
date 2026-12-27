import { useCallback, useEffect, useState } from 'react';
import { UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { loadFriends, type FriendList } from '@/data/friendsRepository';
import { ListSkeleton, SkeletonRegion } from '@/components/feedback/Skeleton';
import { Button } from '@/components/ui/button';
import { FriendsBoard } from '@/features/friends/components/FriendsBoard';

/** Amigos: las solicitudes por responder, la lista y las que se enviaron. */
export function FriendsPage() {
  const { t } = useTranslation();
  const [list, setList] = useState<FriendList>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  useEffect(() => {
    let active = true;
    void loadFriends()
      .then((data) => {
        if (!active) return;
        setList(data);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [version]);

  if (list) return <FriendsBoard list={list} onChange={reload} />;
  return (
    <div className="dashboard-board friends-page">
      <header className="dashboard-board__header">
        <h1 className="flex items-center gap-3">
          <UsersRound className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {t('app.friends.title')}
        </h1>
      </header>
      {failed ? (
        <div className="app-inline-error player-dashboard__error" role="alert">
          <span>{t('app.friends.loadFailed')}</span>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={() => {
              setFailed(false);
              reload();
            }}
          >
            {t('app.playerDashboard.retry')}
          </Button>
        </div>
      ) : (
        <SkeletonRegion label={t('app.common.loading')}>
          <ListSkeleton rows={5} />
        </SkeletonRegion>
      )}
    </div>
  );
}
