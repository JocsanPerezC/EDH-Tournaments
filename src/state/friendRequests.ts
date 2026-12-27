import { useEffect, useSyncExternalStore } from 'react';
import { countFriendRequests } from '@/data/friendsRepository';
import { useAuth } from '@/state/AuthContext';

/** Solicitudes de amistad por responder. El menú de la cuenta sale dos veces: se piden una sola. */
const FRESH_FOR = 60_000;
let state = { account: '', count: 0 };
let askedAt = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const publish = (next: typeof state) => {
  state = next;
  listeners.forEach((listener) => listener());
};

/** Vuelve a contarlas; se llama al responder una. Si falla, queda lo que había. */
export async function refreshFriendRequests() {
  const { account } = state;
  if (!account) return;
  askedAt = Date.now();
  const count = await countFriendRequests().catch(() => undefined);
  if (count !== undefined && state.account === account && count !== state.count)
    publish({ account, count });
}

export function useFriendRequests() {
  const { user, isPlayer, configured } = useAuth();
  const account = configured && isPlayer ? (user?.id ?? '') : '';
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (state.account !== account) {
      publish({ account, count: 0 });
      askedAt = 0;
    }
    if (account && Date.now() - askedAt > FRESH_FOR) void refreshFriendRequests();
  }, [account]);
  return current.account === account ? current.count : 0;
}
