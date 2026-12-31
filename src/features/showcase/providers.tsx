import type { ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { AuthContext, type AuthStore } from '@/state/AuthContext';
import { TournamentContext } from '@/state/TournamentContext';
import type { TournamentStore } from '@/state/tournamentStore';
import type { Tournament } from '@/domain/types';
import { showcaseStandings, showcaseTournament } from '@/features/showcase/fixtures/tournaments';

// Providers mínimos: los componentes leen datos de ejemplo y ninguna acción toca Supabase.

const noop = async () => undefined;
const showcaseUser = {
  id: 'showcase-organizer',
  email: 'organizador@ejemplo.com',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { display_name: 'Organizador demo' },
} as unknown as User;
const showcaseNewUser = {
  ...showcaseUser,
  app_metadata: { provider: 'google', providers: ['google'] },
  user_metadata: { nickname: 'Valeria' },
} as User;

export function ShowcaseAuthProvider({
  children,
  signedIn = true,
  superAdmin = false,
  player = false,
  newAccount = false,
}: {
  children: ReactNode;
  signedIn?: boolean;
  /** Muestra las acciones de superadministración (consola de administración). */
  superAdmin?: boolean;
  /** Una cuenta de jugador, con su navegación. */
  player?: boolean;
  /** Una cuenta recién creada con Google, que aún no termina de configurarse. */
  newAccount?: boolean;
}) {
  const value: AuthStore = {
    user: newAccount ? showcaseNewUser : signedIn ? showcaseUser : null,
    role: signedIn ? (superAdmin ? 'super_admin' : player ? 'player' : 'organizer') : null,
    isAdmin: superAdmin,
    isSuperAdmin: superAdmin,
    isPlayer: player,
    requiresRoleSelection: newAccount,
    requiresLegalConsent: newAccount,
    loading: false,
    configured: signedIn,
    signIn: noop,
    signUp: noop,
    completeRegistrationRole: noop,
    isNicknameAvailable: async () => true,
    saveNickname: async (nickname: string) => nickname,
    resetPassword: noop,
    updatePassword: noop,
    acceptLegalConsent: noop,
    signOut: noop,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const tournamentStore: TournamentStore = {
  tournaments: [showcaseTournament],
  ready: true,
  refreshTournaments: noop,
  createTournament: async () => showcaseTournament,
  updateTournament: () => undefined,
  setTournamentImage: async () => undefined,
  setWinnersImage: async () => undefined,
  removeTournament: async () => true,
  addPlayers: () => ({ added: 0, addedIds: [] }),
  renamePlayer: () => undefined,
  togglePlayer: () => undefined,
  removePlayer: () => undefined,
  pairPlayers: () => undefined,
  separatePair: () => undefined,
  generateRound: noop,
  armTable: noop,
  cancelTable: noop,
  startRound: () => undefined,
  setRoundStatus: () => undefined,
  completeRound: () => undefined,
  movePlayer: () => undefined,
  swapPairs: () => undefined,
  savePod: () => undefined,
  podSaveState: () => undefined,
  reopenRound: () => undefined,
  deleteLastRound: () => undefined,
  standingsFor: () => showcaseStandings,
};

export function ShowcaseTournamentProvider({
  children,
  tournaments,
}: {
  children: ReactNode;
  /** Otros torneos de ejemplo (p. ej. para "Mis torneos"); por defecto, el torneo de muestra. */
  tournaments?: Tournament[];
}) {
  return (
    <TournamentContext.Provider
      value={tournaments ? { ...tournamentStore, tournaments } : tournamentStore}
    >
      {children}
    </TournamentContext.Provider>
  );
}
