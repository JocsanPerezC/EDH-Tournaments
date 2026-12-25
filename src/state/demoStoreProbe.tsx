import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthContext, type AuthStore } from '@/state/AuthContext';
import { TournamentProvider, useTournaments } from '@/state/TournamentContext';

const auth = { user: null, isSuperAdmin: false } as unknown as AuthStore;

/** Solo para pruebas: monta el estado de torneos y devuelve cómo leer su última versión. */
export function setupDemoStore() {
  let store: ReturnType<typeof useTournaments> | undefined;
  function Probe() {
    store = useTournaments();
    return null;
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={auth}>
      <TournamentProvider>{children}</TournamentProvider>
    </AuthContext.Provider>
  );
  render(<Probe />, { wrapper });
  return () => store!;
}
