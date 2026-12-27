import { Navigate, useParams } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { PlayerProfilePage } from '@/features/player/PlayerProfilePage';
import { PublicProfilePage } from '@/features/public/PublicProfilePage';
import { getUserProfile } from '@/lib/account/userProfile';
import { useAuth } from '@/state/AuthContext';

/**
 * /u/:apodo: para un jugador con sesión, la página de esa persona (la suya es /perfil); para los
 * demás, el perfil público.
 */
export function PlayerProfileRoute() {
  const { nickname = '' } = useParams();
  const { configured, isPlayer, loading, requiresLegalConsent, user } = useAuth();
  if (configured && loading) return null;
  if (!user || !isPlayer || requiresLegalConsent) return <PublicProfilePage />;
  if (nickname.toLowerCase() === getUserProfile(user).nickname.toLowerCase())
    return <Navigate to="/perfil" replace />;
  return (
    <Layout>
      <PlayerProfilePage key={nickname} nickname={nickname} />
    </Layout>
  );
}
