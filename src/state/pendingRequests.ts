import { useEffect, useSyncExternalStore } from 'react';
import { countFriendRequests } from '@/data/friendsRepository';
import { countVenueRequests } from '@/data/venuePermissionRepository';
import { useAuth } from '@/state/AuthContext';

/**
 * Solicitudes por responder: de amistad para quien juega, y para usar una sede para quien
 * organiza. El aviso sale en varios sitios del menú: se piden una sola vez.
 */
const FRESH_FOR = 60_000;
type Counter = () => Promise<number>;
let state = { account: '', count: 0 };
let counter: Counter = countFriendRequests;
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
export async function refreshPendingRequests() {
  const { account } = state;
  if (!account) return;
  askedAt = Date.now();
  const count = await counter().catch(() => undefined);
  if (count !== undefined && state.account === account && count !== state.count)
    publish({ account, count });
}

export function usePendingRequests() {
  const { user, isPlayer, role, configured } = useAuth();
  const answers = isPlayer || role === 'organizer';
  const account = configured && answers ? (user?.id ?? '') : '';
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (state.account !== account) {
      counter = isPlayer ? countFriendRequests : countVenueRequests;
      publish({ account, count: 0 });
      askedAt = 0;
    }
    if (account && Date.now() - askedAt > FRESH_FOR) void refreshPendingRequests();
  }, [account, isPlayer]);
  return current.account === account ? current.count : 0;
}
