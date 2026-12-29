import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { VenueUpcoming } from '@/components/venues/VenueUpcoming';
import { getPublicVenue } from '@/data/venueRepository';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress, type PublicVenue } from '@/domain/venues';
import { supabaseConfigured } from '@/lib/supabase/client';
import { useTournaments } from '@/state/TournamentContext';

/** Lo esencial de una sede sin salir del torneo: foto, dirección, contacto y próximas fechas. */
export function VenueModal({
  id,
  name,
  onClose,
}: {
  id: string;
  /** Si ya se sabe, el título no espera a la carga. */
  name?: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { tournaments } = useTournaments();
  // Solo la demo arma la sede con los torneos del navegador.
  const local = supabaseConfigured ? undefined : tournaments;
  const [venue, setVenue] = useState<PublicVenue>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    let live = true;
    void getPublicVenue(id, local ?? []).then(
      (data) => {
        if (!live) return;
        setVenue(data);
        setFailure(data ? undefined : 'app.venues.notFound');
      },
      () => live && setFailure('app.venues.profileFailed'),
    );
    return () => {
      live = false;
    };
  }, [id, local]);
  return (
    <Modal
      title={venue?.name ?? name ?? t('app.venues.where')}
      description={venue && venueAddress(venue, foreignCountry(venue, i18n.language))}
      onClose={onClose}
    >
      <div className="venue-modal">
        {failure ? (
          <p className="app-inline-error" role="alert">
            {t(failure)}
          </p>
        ) : !venue ? (
          <p role="status">{t('app.common.loading')}</p>
        ) : (
          <>
            {venue.imageUrl && (
              <a
                className="venue-profile__photo"
                href={venue.imageUrl}
                target="_blank"
                rel="noreferrer"
              >
                <img src={venue.imageUrl} alt={t('app.venues.imageAlt', { name: venue.name })} />
              </a>
            )}
            <VenueLinks
              place={venue}
              description={
                venue.name +
                ', ' +
                venueAddress(venue, countryName(countryOf(venue), i18n.language))
              }
            />
            <section className="events-section">
              <h3>{t('app.venues.upcoming')}</h3>
              <VenueUpcoming venue={venue} limit={3} heading="h4" />
            </section>
            <Button asChild variant="outline" className="app-button app-button--secondary">
              <Link to={'/s/' + id}>
                {t('app.venues.fullPage')}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
