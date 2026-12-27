import { useState } from 'react';
import { UserPlus, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FriendList } from '@/data/friendsRepository';
import { FriendActions } from '@/components/player/FriendActions';
import { PlayerLink } from '@/components/player/PlayerLink';
import { useFriendship } from '@/components/player/useFriendship';
import { Button } from '@/components/ui/button';
import { AddFriendModal } from '@/features/friends/components/AddFriendModal';
import { FriendRow } from '@/features/friends/components/FriendRow';
import { FriendsList } from '@/features/friends/components/FriendsList';

/** La página de amigos ya cargada; exportada también para el muestrario. */
export function FriendsBoard({ list, onChange }: { list: FriendList; onChange: () => void }) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const { busy, cancel } = useFriendship(onChange);
  const { friends, received, sent } = list;
  const empty = !friends.length && !received.length && !sent.length;
  const addButton = (
    <Button
      type="button"
      className="app-button app-button--primary"
      onClick={() => setAdding(true)}
    >
      <UserPlus aria-hidden="true" />
      {t('app.friends.add')}
    </Button>
  );

  return (
    <div className="dashboard-board friends-page">
      <header className="dashboard-board__header friends-page__header">
        <h1 className="flex items-center gap-3">
          <UsersRound className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {t('app.friends.title')}
        </h1>
        {!empty && addButton}
      </header>

      {empty && (
        <div className="app-empty-state">
          <span aria-hidden="true">
            <UsersRound />
          </span>
          <p>{t('app.friends.empty')}</p>
          {addButton}
        </div>
      )}

      {received.length > 0 && (
        <section className="friends-section friends-requests" aria-labelledby="friends-received">
          <h2 id="friends-received">
            {t('app.friends.received')} <b className="friend-count">{received.length}</b>
          </h2>
          <ul>
            {received.map(({ nickname, avatarUrl, tournament }) => (
              <li key={nickname} className="friend-row">
                <FriendRow
                  nickname={nickname}
                  avatarUrl={avatarUrl}
                  name={
                    <PlayerLink nickname={nickname} avatarUrl={avatarUrl} onChange={onChange} />
                  }
                  detail={tournament && t('app.friends.playedTogether', { tournament })}
                />
                <span className="friend-row__actions">
                  <FriendActions nickname={nickname} relation="received" onChange={onChange} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {friends.length > 0 && <FriendsList friends={friends} />}

      {sent.length > 0 && (
        <section className="friends-section" aria-labelledby="friends-sent">
          <h2 id="friends-sent">{t('app.friends.sent')}</h2>
          <ul>
            {sent.map((person) => (
              <li key={person.nickname} className="friend-row friend-row--sent">
                <FriendRow {...person} detail={t('app.friends.waiting')} />
                <Button
                  type="button"
                  variant="outline"
                  className="app-button app-button--secondary"
                  disabled={busy}
                  aria-label={t('app.friends.cancelName', { name: person.nickname })}
                  onClick={() => void cancel(person.nickname)}
                >
                  {t('app.common.cancel')}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {adding && (
        <AddFriendModal
          suggestions={list.suggestions}
          onClose={() => setAdding(false)}
          onChange={onChange}
        />
      )}
    </div>
  );
}
