// Escenario local de captura: no crea cuentas ni contacta servicios de autenticación.
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/fredoka';
import '@/index.css';
import '@/i18n';
import { AppRouter } from '@/app/AppRouter';
import { FormLimits } from '@/app/FormLimits';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import { AuthContext, useAuth } from '@/state/AuthContext';
import { TournamentProvider } from '@/state/TournamentContext';
import { supabaseConfigured } from '@/lib/supabase/client';

if (supabaseConfigured) throw new Error('La captura exige Supabase desactivado.');
window.history.replaceState(null, '', '/login');

export function LocalSession({
  children,
  signIn,
}: {
  children: ReactNode;
  signIn: () => Promise<void>;
}) {
  const auth = useAuth();
  return (
    <AuthContext.Provider value={{ ...auth, configured: true, signIn }}>
      {children}
    </AuthContext.Provider>
  );
}

export function CaptureApp() {
  const [signedIn, setSignedIn] = useState(false);
  return (
    <BrowserRouter>
      <ShowcaseAuthProvider signedIn={signedIn}>
        <LocalSession
          signIn={async () => {
            setSignedIn(true);
          }}
        >
          <TournamentProvider>
            <FormLimits />
            <AppRouter />
          </TournamentProvider>
        </LocalSession>
      </ShowcaseAuthProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<CaptureApp />);
