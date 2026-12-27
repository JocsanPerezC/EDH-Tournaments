import { Check, Clock, UserPlus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FriendRelation } from '@/data/friendsRepository';
import { useFriendship } from '@/components/player/useFriendship';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';

/** Agregar a un jugador que aún no es amigo, cancelar la solicitud o responder la suya. */
export function FriendActions({
  nickname,
  relation,
  onChange,
}: {
  nickname: string;
  relation: Exclude<FriendRelation, 'self' | 'friends'>;
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const { busy, send, accept, reject, cancel } = useFriendship(onChange);
  const add = async () => {
    const result = await send(nickname);
    if (result && result !== 'sent' && result !== 'accepted')
      showToast(t(`app.friends.errors.${result}`, { name: nickname }), true);
  };

  if (relation === 'received')
    return (
      <>
        <Button
          type="button"
          className="app-button app-button--primary"
          disabled={busy}
          aria-label={t('app.friends.acceptName', { name: nickname })}
          onClick={() => void accept(nickname)}
        >
          <Check aria-hidden="true" />
          {t('app.friends.accept')}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--danger"
          disabled={busy}
          aria-label={t('app.friends.rejectName', { name: nickname })}
          onClick={() => void reject(nickname)}
        >
          <X aria-hidden="true" />
          {t('app.friends.reject')}
        </Button>
      </>
    );
  if (relation === 'sent')
    return (
      <>
        <span className="friend-status">
          <Clock size={16} aria-hidden="true" />
          {t('app.friends.requestSent')}
        </span>
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--secondary"
          disabled={busy}
          aria-label={t('app.friends.cancelName', { name: nickname })}
          onClick={() => void cancel(nickname)}
        >
          {t('app.common.cancel')}
        </Button>
      </>
    );
  return (
    <Button
      type="button"
      className="app-button app-button--primary"
      disabled={busy}
      onClick={() => void add()}
    >
      <UserPlus aria-hidden="true" />
      {t('app.friends.add')}
    </Button>
  );
}
