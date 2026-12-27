import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/state/AuthContext';

/**
 * Marco de las páginas de Configuración. `account` marca las que necesitan una cuenta y `player`,
 * las que solo tiene quien juega. Sin Supabase (modo demo) quedan las del dispositivo.
 */
export function SettingsRoute({
  account = false,
  player = false,
  children,
}: {
  account?: boolean;
  player?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { configured, loading, user, isPlayer } = useAuth();
  if (configured && !loading && !user) return <Navigate to="/login" replace />;
  if (!loading && (((account || player) && !user) || (player && !isPlayer)))
    return <Navigate to="/configuracion" replace />;
  return (
    <Layout>
      {loading ? (
        <div className="app-loading-note">
          <i />
          <span>{t('app.common.loading')}</span>
        </div>
      ) : (
        children
      )}
    </Layout>
  );
}
