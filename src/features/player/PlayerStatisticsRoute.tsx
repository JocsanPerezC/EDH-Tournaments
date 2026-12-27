import { Navigate } from 'react-router-dom';
import { useAuth } from '@/state/AuthContext';
import { OrganizerStatisticsPage } from '@/features/dashboard/OrganizerStatisticsPage';

import { Layout } from '@/components/layout/Layout';

/** /estadisticas: las de los torneos de quien organiza; las de quien juega están en su perfil. */
export function PlayerStatisticsRoute() {
  const { configured, isAdmin, isPlayer, loading, user } = useAuth();
  if (configured && !loading && !user) return <Navigate to="/login" replace />;
  if (!loading && isAdmin) return <Navigate to="/admin" replace />;
  if (!loading && isPlayer) return <Navigate to="/perfil" replace />;
  // Mientras carga la sesión no se sabe el rol.
  return <Layout>{loading ? null : <OrganizerStatisticsPage />}</Layout>;
}
