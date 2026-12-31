import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/layout/Layout';
import { TicketGridSkeleton } from '@/components/feedback/Skeleton';
import { VenueDirectory } from '@/components/venues/VenueDirectory';
import { useAuth } from '@/state/AuthContext';
import { VenuesPage } from '@/features/venues/VenuesPage';

export function VenuesRoute() {
  const { configured, user, loading, role, isAdmin, isPlayer } = useAuth();
  const { t } = useTranslation();
  if (loading) return <TicketGridSkeleton count={2} label={t('app.common.loading')} />;
  if (configured && !user) return <Navigate to="/login" replace />;
  if (isAdmin || isPlayer || (configured && role !== 'organizer'))
    return <Navigate to="/dashboard" replace />;
  return (
    <Layout>
      <VenueDirectory key={user?.id ?? 'demo'}>
        {({ venues, canPublish, update, remove, reload }) =>
          venues === null ? (
            <p role="status" className="events-note">
              {t('app.venues.unavailable')}
            </p>
          ) : (
            <VenuesPage
              venues={venues}
              canPublish={canPublish}
              update={update}
              remove={remove}
              reload={reload}
            />
          )
        }
      </VenueDirectory>
    </Layout>
  );
}
