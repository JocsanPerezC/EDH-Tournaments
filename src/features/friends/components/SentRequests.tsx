import { useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FriendList } from '@/data/friendsRepository';
import { useFriendship } from '@/components/player/useFriendship';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { FriendRow } from '@/features/friends/components/FriendRow';

/** Las solicitudes sin respuesta en una línea; al abrirla se pueden cancelar. */
export function SentRequests({
  sent,
  onChange,
}: {
  sent: FriendList['sent'];
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { busy, cancel } = useFriendship(onChange);
  const listId = useId();
  return (
    <section className="friends-sent">
      <button
        type="button"
        className="friends-sent__toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
      >
        <span className="friends-sent__people">
          {sent.slice(0, 3).map((person) => (
            <Avatar
              key={person.nickname}
              name={person.nickname}
              src={person.avatarUrl}
              className="friend-row__avatar"
            />
          ))}
        </span>
        <span>{t('app.friends.sent', { count: sent.length })}</span>
        <ChevronRight aria-hidden="true" />
      </button>
      <ul id={listId} hidden={!open}>
        {sent.map((person) => (
          <li key={person.nickname}>
            <FriendRow {...person} />
            <Button
              type="button"
              variant="ghost"
              className="friends-sent__cancel"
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
  );
}
