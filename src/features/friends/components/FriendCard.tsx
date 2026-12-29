import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Friend } from '@/data/friendsRepository';
import { CardArt } from '@/components/decks/CardArt';
import { ColorPips } from '@/components/decks/ColorPips';
import { Avatar } from '@/components/ui/Avatar';

/** Un amigo es la carta de su comandante más jugado; al tocarla se abre su página. */
export function FriendCard({
  friend: { nickname, avatarUrl, visible, commander },
  image,
  loading,
  dealt,
}: {
  friend: Friend;
  image?: string;
  /** Aún se busca su arte: el reverso solo sale si tarda. */
  loading: boolean;
  /** Acaba de aceptarse: entra como una carta repartida. */
  dealt: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Link
      className={`friend-card${dealt ? ' is-dealt' : ''}${loading && commander ? ' is-loading' : ''}`}
      to={`/u/${encodeURIComponent(nickname)}`}
    >
      <CardArt image={image} />
      {avatarUrl && <Avatar name={nickname} src={avatarUrl} className="friend-card__avatar" />}
      <span className="friend-card__plate">
        <strong>{nickname}</strong>
        <small>
          {commander?.name ?? t(visible ? 'app.friends.noCommander' : 'app.friends.privateProfile')}
        </small>
        {commander && <ColorPips colors={commander.colors} />}
      </span>
    </Link>
  );
}
