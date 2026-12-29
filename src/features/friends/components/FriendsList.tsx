import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Friend } from '@/data/friendsRepository';
import { useCommanderArt } from '@/components/decks/useCommanderArt';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/FilterControls';
import { plainText } from '@/domain/places';
import { FriendCard } from '@/features/friends/components/FriendCard';

/** «Tus amigos» como cartas, en orden alfabético, con el buscador y «Agregar amigo». */
export function FriendsList({ friends, onAdd }: { friends: Friend[]; onAdd: () => void }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  // Quiénes estaban al abrir la página: los que lleguen después entran repartidos.
  const [initial] = useState(() => new Set(friends.map(({ nickname }) => nickname)));
  const art = useCommanderArt(friends.flatMap(({ commander }) => commander?.name ?? []));
  const found = friends
    .filter(({ nickname }) => plainText(nickname).includes(plainText(query)))
    .sort((a, b) => a.nickname.localeCompare(b.nickname, i18n.language, { sensitivity: 'base' }));
  return (
    <section className="friends-section" aria-labelledby="friends-list">
      <h2 id="friends-list">{t('app.friends.list', { total: friends.length })}</h2>
      <div className="friends-find">
        <SearchField value={query} onChange={setQuery} label={t('app.friends.search')} />
        <Button type="button" className="app-button app-button--primary" onClick={onAdd}>
          <UserPlus aria-hidden="true" />
          <span>{t('app.friends.add')}</span>
        </Button>
      </div>
      <p className="sr-only" role="status">
        {query.trim() && t('app.friends.results', { count: found.length })}
      </p>
      {!found.length && query.trim() && (
        <p className="friends-none">{t('app.friends.noMatch', { query: query.trim() })}</p>
      )}
      <ul className="friend-cards">
        {found.map((friend) => (
          <li key={friend.nickname}>
            <FriendCard
              friend={friend}
              image={friend.commander && art?.[friend.commander.name]}
              loading={!art}
              dealt={!initial.has(friend.nickname)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
