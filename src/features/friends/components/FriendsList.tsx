import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Friend } from '@/data/friendsRepository';
import { ColorPips } from '@/components/decks/ColorPips';
import { SearchField } from '@/components/ui/FilterControls';
import { plainText } from '@/domain/places';
import { FriendRow } from '@/features/friends/components/FriendRow';

/** «Tus amigos», en orden alfabético y con buscador. Cada uno abre su página. */
export function FriendsList({ friends }: { friends: Friend[] }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const found = friends
    .filter(({ nickname }) => plainText(nickname).includes(plainText(query)))
    .sort((a, b) => a.nickname.localeCompare(b.nickname, i18n.language, { sensitivity: 'base' }));
  return (
    <section className="friends-section" aria-labelledby="friends-list">
      <h2 id="friends-list">{t('app.friends.list', { total: friends.length })}</h2>
      <SearchField value={query} onChange={setQuery} label={t('app.friends.search')} />
      <p className="sr-only" role="status">
        {query.trim() && t('app.friends.results', { count: found.length })}
      </p>
      {!found.length && (
        <p className="friends-none">{t('app.friends.noMatch', { query: query.trim() })}</p>
      )}
      <ul>
        {found.map((friend) => (
          <li key={friend.nickname}>
            <Link className="friend-row" to={`/u/${encodeURIComponent(friend.nickname)}`}>
              <FriendRow
                nickname={friend.nickname}
                avatarUrl={friend.avatarUrl}
                detail={<Detail friend={friend} />}
              />
              <ChevronRight aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Detail({ friend: { visible, commander } }: { friend: Friend }) {
  const { t } = useTranslation();
  if (!visible) return t('app.friends.privateProfile');
  if (!commander) return t('app.friends.noCommander');
  return (
    <>
      <span>{commander.name}</span>
      <ColorPips colors={commander.colors} />
    </>
  );
}
