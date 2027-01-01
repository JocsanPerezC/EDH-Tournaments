import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/state/AuthContext';
import { clearReturnPath, savedReturnPath } from '@/lib/account/returnPath';
import { reloadForStaleChunk } from '@/lib/chunkReload';
import { AppErrorBoundary } from '@/components/feedback/AppErrorBoundary';
import { RouteLoading } from '@/components/feedback/RouteLoading';
import { usePreloadScreens } from '@/app/usePreloadScreens';

// Cada pantalla se descarga al visitarla; así quien abre un enlace público o el
// dashboard no descarga el landing (y GSAP), ni el landing el marco de la app.
function lazyNamed<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  type Page = Extract<M[K], ComponentType<any>>;
  return lazy<Page>(async () => {
    try {
      return { default: (await load())[name] as Page };
    } catch (error) {
      // Chunk de un despliegue anterior: recarga y espera, en lugar de mostrar el error.
      if (reloadForStaleChunk()) await new Promise(() => {});
      throw error;
    }
  });
}
const landing = () => import('@/features/landing/LandingPage');
// En la portada, la descarga del landing empieza en paralelo con el arranque de React.
if (typeof window !== 'undefined' && ['/', '/en'].includes(window.location.pathname))
  void landing();
const legal = () => import('@/features/legal/LegalPages');
const auth = () => import('@/features/auth/AuthPage');
const tournaments = () => import('@/features/tournaments/routes');
const PrivacyPolicyPage = lazyNamed(legal, 'PrivacyPolicyPage');
const TermsPage = lazyNamed(legal, 'TermsPage');
const AboutPage = lazyNamed(() => import('@/features/about/AboutPage'), 'AboutPage');
const PublicContactPage = lazyNamed(() => import('@/features/about/ContactPage'), 'ContactPage');
const LandingPage = lazyNamed(landing, 'LandingPage');
const Layout = lazyNamed(() => import('@/components/layout/Layout'), 'Layout');
const TrialPage = lazyNamed(() => import('@/features/trial/TrialPage'), 'TrialPage');
const ComponentShowcasePage = lazyNamed(
  () => import('@/features/showcase/ComponentShowcasePage'),
  'ComponentShowcasePage',
);
const CompleteRolePage = lazyNamed(
  () => import('@/features/auth/CompleteRolePage'),
  'CompleteRolePage',
);
const JoinTournamentPage = lazyNamed(
  () => import('@/features/player/JoinTournamentPage'),
  'JoinTournamentPage',
);
const settings = () => import('@/features/profile/settingsPages');
const ProfilePage = lazyNamed(() => import('@/features/profile/ProfilePage'), 'ProfilePage');
const MyDataPage = lazyNamed(() => import('@/features/profile/MyDataPage'), 'MyDataPage');
const SettingsRoute = lazyNamed(settings, 'SettingsRoute');
const AppSettingsPage = lazyNamed(settings, 'AppSettingsPage');
const ProfileDataPage = lazyNamed(settings, 'ProfileDataPage');
const PrivacySettingsPage = lazyNamed(settings, 'PrivacySettingsPage');
const AccessPage = lazyNamed(settings, 'AccessPage');
const PreferencesPage = lazyNamed(settings, 'PreferencesPage');
const HelpPage = lazyNamed(settings, 'HelpPage');
const ContactPage = lazyNamed(settings, 'ContactPage');
const AboutAppPage = lazyNamed(settings, 'AboutAppPage');
const LegalConsent = lazyNamed(() => import('@/features/auth/LegalConsent'), 'LegalConsent');
const Auth = lazyNamed(auth, 'Auth');
const ConfirmedAccount = lazyNamed(
  () => import('@/features/auth/ConfirmedAccount'),
  'ConfirmedAccount',
);
const Dashboard = lazyNamed(() => import('@/features/dashboard/Dashboard'), 'Dashboard');
const CounterRoute = lazyNamed(() => import('@/features/counter/CounterRoute'), 'CounterRoute');
const FriendsRoute = lazyNamed(() => import('@/features/friends/FriendsRoute'), 'FriendsRoute');
const events = () => import('@/features/events/EventsRoute');
const EventsRoute = lazyNamed(events, 'EventsRoute');
const VenuesRoute = lazyNamed(() => import('@/features/venues/VenuesRoute'), 'VenuesRoute');
const PublicVenueRoute = lazyNamed(
  () => import('@/features/venues/PublicVenueRoute'),
  'PublicVenueRoute',
);
const PublicEventRoute = lazyNamed(events, 'PublicEventRoute');
const NewTournament = lazyNamed(
  () => import('@/features/tournaments/NewTournament'),
  'NewTournament',
);
const TournamentLayout = lazyNamed(tournaments, 'TournamentLayout');
const Overview = lazyNamed(tournaments, 'Overview');
const Players = lazyNamed(tournaments, 'Players');
const Rounds = lazyNamed(tournaments, 'Rounds');
const Standings = lazyNamed(tournaments, 'Standings');
const Settings = lazyNamed(tournaments, 'Settings');
const PublicView = lazyNamed(() => import('@/features/public/PublicView'), 'PublicView');
const PlayerProfileRoute = lazyNamed(
  () => import('@/features/player/PlayerProfileRoute'),
  'PlayerProfileRoute',
);
const AdminRoute = lazyNamed(() => import('@/features/admin/AdminRoute'), 'AdminRoute');

export function AppRouter() {
  useTranslation();
  usePreloadScreens();
  const { pathname, search } = useLocation();
  /** La página con la que se abrió la app en esta pestaña. */
  const [arrival] = useState(pathname);
  return (
    <AppErrorBoundary resetKey={pathname}>
      <ReturnAfterSignIn />
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/en" element={<LandingPage />} />
          <Route path="/trial" element={<TrialPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<PublicContactPage />} />
          <Route
            path="/muestrario"
            element={
              <LocalOnly>
                <ComponentShowcasePage />
              </LocalOnly>
            }
          />
          <Route
            path="/unirse"
            element={
              <ConsentGuard>
                <Layout>
                  <JoinTournamentPage />
                </Layout>
              </ConsentGuard>
            }
          />
          <Route
            path="/unirse/:token"
            element={
              <ConsentGuard>
                <Layout>
                  <JoinTournamentPage />
                </Layout>
              </ConsentGuard>
            }
          />
          <Route
            path="/perfil"
            element={
              <ConsentGuard>
                <ProfilePage />
              </ConsentGuard>
            }
          />
          <Route
            path="/mis-datos"
            element={
              <ConsentGuard>
                <MyDataPage />
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion"
            element={
              <ConsentGuard>
                <SettingsRoute>
                  <AppSettingsPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/perfil"
            element={
              <ConsentGuard>
                <SettingsRoute account>
                  <ProfileDataPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/privacidad"
            element={
              <ConsentGuard>
                <SettingsRoute player>
                  <PrivacySettingsPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/acceso"
            element={
              <ConsentGuard>
                <SettingsRoute account>
                  <AccessPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/preferencias"
            element={
              <ConsentGuard>
                <SettingsRoute>
                  <PreferencesPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/ayuda"
            element={
              <ConsentGuard>
                <SettingsRoute>
                  <HelpPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/ayuda/contacto"
            element={
              <ConsentGuard>
                <SettingsRoute>
                  <ContactPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/configuracion/ayuda/acerca"
            element={
              <ConsentGuard>
                <SettingsRoute>
                  <AboutAppPage />
                </SettingsRoute>
              </ConsentGuard>
            }
          />
          <Route
            path="/completar-perfil"
            element={
              <Layout showHeader={false}>
                <CompleteRolePage />
              </Layout>
            }
          />
          <Route path="/legal-consent" element={<LegalConsent />} />
          <Route path="/login" element={<Auth screen="login" />} />
          <Route path="/register" element={<Auth screen="register" />} />
          <Route path="/forgot-password" element={<Auth screen="recovery" />} />
          <Route path="/reset-password" element={<Auth screen="reset" />} />
          <Route path="/auth/confirmed" element={<ConfirmedAccount />} />
          <Route
            path="/dashboard"
            element={
              <ConsentGuard>
                <Dashboard />
              </ConsentGuard>
            }
          />
          <Route
            path="/dashboard/tournaments"
            element={
              <ConsentGuard>
                <Dashboard view="tournaments" />
              </ConsentGuard>
            }
          />
          <Route
            path="/amigos"
            element={
              <ConsentGuard>
                <FriendsRoute />
              </ConsentGuard>
            }
          />
          {/* Ahora son pestañas; los enlaces de antes siguen sirviendo. */}
          <Route path="/estadisticas" element={<Navigate to={'/perfil' + search} replace />} />
          <Route path="/historial" element={<Navigate to="/perfil?view=history" replace />} />
          <Route path="/mazos" element={<Navigate to="/perfil?view=decks" replace />} />
          <Route
            path="/contador"
            element={
              <ConsentGuard>
                <CounterRoute />
              </ConsentGuard>
            }
          />
          <Route
            path="/admin"
            element={
              <ConsentGuard>
                <AdminRoute />
              </ConsentGuard>
            }
          />
          <Route
            path="/tournaments/new"
            element={
              <ConsentGuard>
                <NewTournament />
              </ConsentGuard>
            }
          />
          <Route
            path="/tournaments/:id/*"
            element={
              <ConsentGuard>
                <TournamentLayout />
              </ConsentGuard>
            }
          >
            <Route index element={<Overview />} />
            <Route path="players" element={<Players />} />
            <Route path="rounds" element={<Rounds />} />
            <Route path="standings" element={<Standings />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route element={<SharedPage arrival={arrival} />}>
            <Route path="/t/:slug" element={<PublicView />} />
            <Route path="/e/:id" element={<PublicEventRoute />} />
            <Route path="/s/:id" element={<PublicVenueRoute />} />
            <Route path="/u/:nickname" element={<PlayerProfileRoute />} />
          </Route>
          <Route
            path="/sedes"
            element={
              <ConsentGuard>
                <VenuesRoute />
              </ConsentGuard>
            }
          />
          <Route
            path="/eventos/:id?/:section?"
            element={
              <ConsentGuard>
                <EventsRoute />
              </ConsentGuard>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppErrorBoundary>
  );
}

/** Después de entrar con Google, que recarga la app, sigue a donde iba. */
function ReturnAfterSignIn() {
  const { loading, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const path = savedReturnPath();
    const resumePaths = ['/', '/login', '/register', '/auth/confirmed', '/dashboard'];
    if (!user || loading || !path || !resumePaths.includes(location.pathname)) return;
    navigate(path, { replace: true });
  }, [loading, location.pathname, navigate, user]);

  return null;
}

/**
 * Un enlace compartido se abre sin cuenta. Desde ahí, ir a otro torneo, evento, sede o perfil pide
 * entrar y después lleva a donde se iba.
 */
function SharedPage({ arrival }: { arrival: string }) {
  const { configured, loading, user } = useAuth();
  const { pathname, search } = useLocation();
  const path = pathname + search;
  useEffect(() => {
    if (user && savedReturnPath() === path) clearReturnPath();
  }, [path, user]);
  if (configured && !loading && !user && pathname !== arrival)
    return <Navigate to={`/login?next=${encodeURIComponent(path)}`} replace />;
  return <Outlet />;
}

function LocalOnly({ children }: { children: React.ReactNode }) {
  const localHosts = ['localhost', '127.0.0.1', '::1'];
  return typeof window !== 'undefined' && localHosts.includes(window.location.hostname) ? (
    <>{children}</>
  ) : (
    <Navigate to="/" replace />
  );
}

function ConsentGuard({ children }: { children: React.ReactNode }) {
  const { user, requiresLegalConsent, requiresRoleSelection } = useAuth();
  const location = useLocation();
  if (user && requiresRoleSelection)
    return (
      <Navigate
        to={`/completar-perfil?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`}
        replace
      />
    );
  return user && requiresLegalConsent ? (
    <Navigate
      to={`/legal-consent?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`}
      replace
    />
  ) : (
    <>{children}</>
  );
}
