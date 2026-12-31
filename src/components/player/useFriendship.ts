import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  answerFriendRequest,
  cancelFriendRequest,
  removeFriend,
  sendFriendRequest,
  type FriendRequestResult,
} from '@/data/friendsRepository';
import { showToast } from '@/components/ui/toast';
import { refreshPendingRequests } from '@/state/pendingRequests';

/** Acciones de amistad: guardan, avisan y llaman a `onChange` para recargar lo que se ve. */
export function useFriendship(onChange: () => void) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  /** Hace el cambio y devuelve su resultado; `undefined` si falló, ya avisado. */
  const run = async <Result>(change: () => Promise<Result>) => {
    setBusy(true);
    try {
      const result = await change();
      void refreshPendingRequests();
      onChange();
      return result;
    } catch {
      showToast(t('app.friends.errors.failed'), true);
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  const act = (key: string, name: string, change: () => Promise<void>) =>
    run(async () => {
      await change();
      showToast(t(`app.friends.toast.${key}`, { name }));
    });

  return {
    busy,
    /** Quien llama muestra el motivo si no se pudo enviar. */
    send: (name: string): Promise<FriendRequestResult | undefined> =>
      run(async () => {
        const result = await sendFriendRequest(name);
        if (result === 'sent' || result === 'accepted')
          showToast(t(`app.friends.toast.${result}`, { name }));
        return result;
      }),
    accept: (name: string) => act('accepted', name, () => answerFriendRequest(name, true)),
    reject: (name: string) => act('rejected', name, () => answerFriendRequest(name, false)),
    cancel: (name: string) => act('canceled', name, () => cancelFriendRequest(name)),
    remove: (name: string) => act('removed', name, () => removeFriend(name)),
  };
}
