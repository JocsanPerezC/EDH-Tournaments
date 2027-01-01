import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useTournament } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { Header } from '@/components/layout/PublicHeader';
import { AuthenticatedShell, type SidebarSections } from '@/components/layout/AuthenticatedShell';

function CompletionRedirect() {
  const { id } = useParams();
  const tournament = useTournament(id);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (
      tournament &&
      location.pathname.endsWith('/rounds') &&
      sessionStorage.getItem('torneos-tcg.completed-tournament') === tournament.id
    ) {
      sessionStorage.removeItem('torneos-tcg.completed-tournament');
      navigate(`/tournaments/${tournament.id}/standings`, { replace: true });
    }
  }, [tournament, location.pathname, navigate]);
  return null;
}
export function Layout({
  children,
  wide = false,
  immersive = false,
  inside,
  showHeader = true,
  hideNavigation = false,
  sidebarSections,
}: {
  children: React.ReactNode;
  wide?: boolean;
  immersive?: boolean;
  /** Dentro de un torneo o de un evento propio. */
  inside?: 'tournament' | 'event';
  showHeader?: boolean;
  /** Para flujos temporales que no deben mostrar la sesión de la cuenta. */
  hideNavigation?: boolean;
  /** Navegación propia de la pantalla en el sidebar de escritorio. */
  sidebarSections?: SidebarSections;
}) {
  const { configured, requiresLegalConsent, requiresRoleSelection, user } = useAuth();
  const signedIn =
    !hideNavigation && configured && user && !requiresLegalConsent && !requiresRoleSelection;
  return signedIn ? (
    <>
      <AuthenticatedShell
        wide={wide}
        immersive={immersive}
        inside={inside}
        sidebarSections={sidebarSections}
      >
        <CompletionRedirect />
        {children}
      </AuthenticatedShell>
      <ToastViewport />
    </>
  ) : (
    <>
      {showHeader && <Header />}
      <CompletionRedirect />
      <main
        className={`mx-auto min-h-[calc(100vh-72px)] w-full ${wide ? 'max-w-7xl' : 'max-w-6xl'} px-4 pb-8 ${showHeader ? 'pt-24' : 'pt-8'}`}
      >
        {children}
      </main>
      <ToastViewport />
    </>
  );
}
