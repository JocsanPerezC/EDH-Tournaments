import { useState } from 'react';
import { ArrowLeft, CircleHelp, LockKeyhole, UserMinus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PlayerCardData } from '@/data/friendsRepository';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { StatisticsSkeleton } from '@/components/feedback/Skeleton';
import { FriendActions } from '@/components/player/FriendActions';
import { useFriendship } from '@/components/player/useFriendship';
import { usePlayerCard } from '@/components/player/usePlayerCard';
import { ActionMenu } from '@/components/ui/ActionMenu';
import {
  EmptyPanel,
  PlayerMasthead,
  PlayerTabs,
  ProfileDecks,
  ProfileHistory,
  ProfileStatistics,
} from '@/features/player/components/PlayerProfile';

/** La página de otro jugador (/u/:apodo) para quien también juega: se llega desde Amigos. */
export function PlayerProfilePage({ nickname }: { nickname: string }) {
  const { t } = useTranslation();
  const { card, failed, reload } = usePlayerCard(nickname);
  return (
    <div className="player-statistics public-profile player-profile">
      <Link to="/amigos" className="public-scoreboard__back">
        <ArrowLeft size={16} aria-hidden />
        {t('app.friends.title')}
      </Link>
      {card ? (
        <PlayerProfileView card={card} onChange={reload} />
      ) : failed || card === null ? (
        <EmptyPanel icon={<CircleHelp />}>
          {t(failed ? 'app.friends.player.loadFailed' : 'app.friends.player.missing')}
        </EmptyPanel>
      ) : (
        <StatisticsSkeleton label={t('app.common.loading')} count={7} />
      )}
    </div>
  );
}

/** El jugador ya cargado; exportado también para el muestrario. */
export function PlayerProfileView({
  card,
  onChange,
}: {
  card: PlayerCardData;
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState(false);
  const { remove } = useFriendship(onChange);
  const { nickname, avatarUrl, memberSince, relation, profile } = card;
  return (
    <>
      <PlayerMasthead nickname={nickname} avatarUrl={avatarUrl} memberSince={memberSince}>
        {relation === 'friends' ? (
          <ActionMenu
            label={t('app.common.optionsFor', { name: nickname })}
            actions={[
              {
                label: t('app.friends.remove'),
                icon: UserMinus,
                danger: true,
                onSelect: () => setRemoving(true),
              },
            ]}
          />
        ) : (
          relation !== 'self' && (
            <div className="profile-actions">
              <FriendActions nickname={nickname} relation={relation} onChange={onChange} />
            </div>
          )
        )}
      </PlayerMasthead>
      {profile ? (
        <PlayerTabs
          nickname={nickname}
          statistics={<ProfileStatistics profile={profile} />}
          history={<ProfileHistory profile={profile} />}
          decks={<ProfileDecks profile={profile} />}
        />
      ) : (
        <EmptyPanel icon={<LockKeyhole />}>{t('app.friends.privateProfile')}</EmptyPanel>
      )}
      {removing && (
        <ConfirmModal
          title={t('app.friends.remove')}
          description={t('app.friends.removeConfirm', { name: nickname })}
          confirmLabel={t('app.friends.removeShort')}
          destructive
          onClose={() => setRemoving(false)}
          onConfirm={() => {
            setRemoving(false);
            void remove(nickname);
          }}
        />
      )}
    </>
  );
}
