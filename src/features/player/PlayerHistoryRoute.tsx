import { Navigate } from 'react-router-dom';
import { useAuth } from '@/state/AuthContext';
import { Layout } from '@/components/layout/Layout';
import { PlayerHistoryPage } from '@/features/player/PlayerHistoryPage';

/** /historial: exclusiva de quienes juegan. */
export function PlayerHistoryRoute() {
  const { configured, isPlayer, loading, user } = useAuth();
  if (configured && !loading && !user) return <Navigate to="/login" replace />;
  if (!loading && !isPlayer) return <Navigate to="/dashboard" replace />;
  // Mientras carga la sesión no se piden datos.
  return <Layout>{loading ? null : <PlayerHistoryPage />}</Layout>;
}
