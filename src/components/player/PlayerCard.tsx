import { LockKeyhole, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PlayerCardData } from '@/data/friendsRepository';
import type { PublicProfile } from '@/data/publicProfileRepository';
import { ColorPips } from '@/components/decks/ColorPips';
import { FriendActions } from '@/components/player/FriendActions';
import { useMemberSince } from '@/components/player/useMemberSince';
import { usePlayerCard } from '@/components/player/usePlayerCard';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/modal';
import { profileCommanders, profileStatistics, winRate } from '@/domain/publicProfile';
import { useAuth } from '@/state/AuthContext';

/** Ficha de un jugador en un diálogo: quién es, cómo le va y agregarlo como amigo. */
export function PlayerCard({
  nickname,
  avatarUrl,
  onClose,
  onChange,
}: {
  nickname: string;
  avatarUrl?: string;
  onClose: () => void;
  /** Cambió la amistad: para recargar la lista desde la que se abrió. */
  onChange?: () => void;
}) {
  const { t } = useTranslation();
  const { card, failed, reload } = usePlayerCard(nickname);
  const { isPlayer } = useAuth();
  const memberSince = useMemberSince();

  return (
    <Modal
      title={card?.nickname ?? nickname}
      description={card ? memberSince(card.memberSince) : undefined}
      onClose={onClose}
      dialogClassName="player-card"
    >
      <Avatar
        name={card?.nickname ?? nickname}
        src={card?.avatarUrl ?? avatarUrl}
        className="player-card__avatar"
      />
      {card ? (
        <PlayerCardBody
          card={card}
          canAdd={isPlayer}
          onChange={() => {
            reload();
            onChange?.();
          }}
        />
      ) : failed || card === null ? (
        <p role="alert" className="app-field-error">
          {t(failed ? 'app.friends.player.loadFailed' : 'app.friends.player.missing')}
        </p>
      ) : (
        <div className="app-loading-note">
          <i />
          <span>{t('app.friends.player.loading', { name: nickname })}</span>
        </div>
      )}
    </Modal>
  );
}

/** Lo que muestra la ficha ya cargada; exportado también para el muestrario. */
export function PlayerCardBody({
  card,
  canAdd,
  onChange,
}: {
  card: PlayerCardData;
  /** Solo las cuentas de jugador tienen amigos. */
  canAdd: boolean;
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const { nickname, relation, profile } = card;
  return (
    <>
      {profile ? (
        <Numbers profile={profile} />
      ) : (
        <p className="player-card__locked">
          <LockKeyhole size={20} aria-hidden="true" />
          {t('app.friends.privateProfile')}
        </p>
      )}
      {canAdd && relation !== 'self' && (
        <div className="player-card__actions">
          {relation === 'friends' ? (
            <span className="friend-status">
              <UsersRound size={16} aria-hidden="true" />
              {t('app.friends.areFriends')}
            </span>
          ) : (
            <FriendActions nickname={nickname} relation={relation} onChange={onChange} />
          )}
        </div>
      )}
    </>
  );
}

function Numbers({ profile }: { profile: PublicProfile }) {
  const { t } = useTranslation();
  const statistics = profileStatistics(profile.history);
  const [favorite] = profileCommanders(profile.history);
  const rate = winRate(statistics);
  const numbers = [
    [t('app.common.winRate'), rate === undefined ? '—' : `${rate}%`],
    [t('app.playerHistory.tournaments'), statistics.tournamentsPlayed],
    [t('app.playerStatistics.podiums'), statistics.podiums],
  ];
  return (
    <>
      <dl className="player-card__numbers">
        {numbers.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {favorite && (
        <p className="player-card__deck">
          {favorite.image && <img src={favorite.image} alt="" />}
          <span>
            <small>{t('app.friends.player.favorite')}</small>
            <strong>{favorite.name}</strong>
          </span>
          <ColorPips colors={favorite.colors} />
        </p>
      )}
    </>
  );
}
