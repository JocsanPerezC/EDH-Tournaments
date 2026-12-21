// Solo para capturas locales: componentes reales, sesión ficticia y persistencia local.
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/fredoka';
import '@/index.css';
import '@/i18n';
import { AppRouter } from '@/app/AppRouter';
import { FormLimits } from '@/app/FormLimits';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import { TournamentProvider } from '@/state/TournamentContext';
import { supabaseConfigured } from '@/lib/supabase/client';

if (supabaseConfigured) throw new Error('La captura exige Supabase desactivado.');
window.history.replaceState(null, '', '/tournaments/new');

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <ShowcaseAuthProvider>
      <TournamentProvider>
        <FormLimits />
        <AppRouter />
      </TournamentProvider>
    </ShowcaseAuthProvider>
  </BrowserRouter>,
);
