import { useEffect } from 'react';
import { useAuth } from '@/state/AuthContext';
import { inBackground } from '@/lib/chunkReload';

const home = () => import('@/features/dashboard/Dashboard');
const events = () => import('@/features/events/EventsRoute');
const profile = () => import('@/features/profile/ProfilePage');
const settings = () => import('@/features/profile/settingsPages');

/** Lo que cada rol tiene en su menú, en el orden en que más se abre. */
const screens = {
  admin: [() => import('@/features/admin/AdminRoute'), settings],
  player: [
    home,
    events,
    () => import('@/features/player/JoinTournamentPage'),
    () => import('@/features/counter/CounterRoute'),
    profile,
    settings,
    () => import('@/features/friends/FriendsRoute'),
  ],
  organizer: [
    home,
    () => import('@/features/tournaments/routes'),
    events,
    () => import('@/features/tournaments/NewTournament'),
    () => import('@/features/venues/VenuesRoute'),
    settings,
    profile,
  ],
};

/**
 * Descarga las pantallas del menú con la app ya abierta, de una en una y en los ratos libres, para
 * que la primera visita a cada una no espere. No lo hace con el ahorro de datos del navegador.
 */
export function usePreloadScreens() {
  const { user, loading, isAdmin, isPlayer, requiresLegalConsent, requiresRoleSelection } =
    useAuth();
  const ready = Boolean(user) && !loading && !requiresLegalConsent && !requiresRoleSelection;
  const role = isAdmin ? 'admin' : isPlayer ? 'player' : 'organizer';
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!ready || connection?.saveData) return;
    let stopped = false;
    const timer = window.setTimeout(async () => {
      for (const load of screens[role]) {
        await idle();
        if (stopped) return;
        // Sin conexión no se insiste: cada pantalla se descargará al abrirla.
        if (!(await inBackground(load))) return;
      }
    }, 1200);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [ready, role]);
}

/** Safari no tiene `requestIdleCallback`. */
const idle = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window)
      window.requestIdleCallback(() => resolve(), { timeout: 2000 });
    else setTimeout(resolve, 200);
  });
