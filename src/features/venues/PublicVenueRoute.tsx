import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useAuth } from '@/state/AuthContext';
import { useTournaments } from '@/state/TournamentContext';
import { Layout } from '@/components/layout/Layout';
import { TicketGridSkeleton } from '@/components/feedback/Skeleton';
import { Button } from '@/components/ui/button';
import type { PublicVenue } from '@/domain/venues';
import { getPublicVenue } from '@/data/venueRepository';
import { PublicVenuePage } from '@/features/venues/PublicVenuePage';

export function PublicVenueRoute() {
  const { id } = useParams();
  return (
    <Layout>
      <VenueProfile key={id} id={id ?? ''} />
    </Layout>
  );
}

function VenueProfile({ id }: { id: string }) {
  const { t } = useTranslation();
  const { isPlayer, role, configured } = useAuth();
  const { tournaments } = useTournaments();
  const [venue, setVenue] = useState<PublicVenue>();
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState('');
  const [revision, setRevision] = useState(0);
  const local = configured ? undefined : tournaments;
  useEffect(() => {
    let live = true;
    void getPublicVenue(id, local ?? []).then(
      (data) => {
        if (!live) return;
        setVenue(data);
        setFailure(data ? '' : 'app.venues.notFound');
        setLoading(false);
      },
      () => {
        if (!live) return;
        setFailure('app.venues.profileFailed');
        setLoading(false);
      },
    );
    return () => {
      live = false;
    };
  }, [id, revision, local]);

  const organizer = role === 'organizer' || !configured;
  return (
    <div className="events-page">
      <header className="events-heading">
        <Link
          className="events-link"
          to={isPlayer ? '/eventos?tab=venues' : organizer ? '/sedes' : '/'}
        >
          <ArrowLeft size={16} aria-hidden />
          {t(
            isPlayer ? 'app.events.explore' : organizer ? 'app.venues.title' : 'app.public.goHome',
          )}
        </Link>
        <Button
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setRevision((n) => n + 1);
          }}
          variant="outline"
          className="app-button app-button--secondary"
        >
          <RefreshCw size={16} aria-hidden />
          {t('app.public.refresh')}
        </Button>
      </header>
      {loading ? (
        <TicketGridSkeleton count={2} label={t('app.common.loading')} />
      ) : failure ? (
        <p className="app-inline-error" role="alert">
          {t(failure)}
        </p>
      ) : (
        venue && <PublicVenuePage venue={venue} />
      )}
    </div>
  );
}
