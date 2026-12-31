import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Button } from '@/components/ui/button';
import { foreignCountry } from '@/domain/countries';
import { venueAddress, type SharedVenue } from '@/domain/venues';

/** Sedes de otros organizadores: las que se pueden usar y las solicitudes enviadas. */
export function SharedVenues({
  venues,
  busy,
  onLeave,
}: {
  venues: SharedVenue[];
  busy: boolean;
  onLeave: (venue: SharedVenue) => void;
}) {
  const { t, i18n } = useTranslation();
  const [leaving, setLeaving] = useState<SharedVenue>();
  if (!venues.length) return null;
  return (
    <section className="shared-venues" aria-labelledby="sedes-ajenas">
      <h2 id="sedes-ajenas">{t('app.venues.sharing.shared')}</h2>
      <ul className="events-cards">
        {venues.map((venue) => (
          <li key={venue.id} className="app-panel events-section venue-card">
            <div className="venue-card__top">
              <span className="venue-card__icon" aria-hidden="true">
                {venue.imageUrl ? <img src={venue.imageUrl} alt="" /> : <Store size={20} />}
              </span>
              <div className="venue-card__name">
                <h2>
                  {venue.isPublic ? <Link to={'/s/' + venue.id}>{venue.name}</Link> : venue.name}
                </h2>
                <small>{t('app.venues.sharing.by', { name: venue.ownerName })}</small>
              </div>
            </div>
            <div className="venue-card__details">
              <p>{venueAddress(venue, foreignCountry(venue, i18n.language))}</p>
              {venue.status !== 'accepted' && (
                <p className="shared-venues__state">
                  {t(
                    venue.status === 'pending'
                      ? 'app.venues.sharing.waiting'
                      : 'app.venues.sharing.already.rejected',
                    { name: venue.ownerName },
                  )}
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--secondary"
              disabled={busy}
              onClick={() => (venue.status === 'accepted' ? setLeaving(venue) : onLeave(venue))}
            >
              {t(
                'app.venues.sharing.' +
                  { accepted: 'leave', pending: 'cancel', rejected: 'dismiss' }[venue.status],
              )}
            </Button>
          </li>
        ))}
      </ul>
      {leaving && (
        <ConfirmModal
          title={t('app.venues.sharing.leaveTitle', { name: leaving.name })}
          description={t('app.venues.sharing.leaveHelp')}
          confirmLabel={t('app.venues.sharing.leave')}
          destructive
          onClose={() => setLeaving(undefined)}
          onConfirm={() => {
            onLeave(leaving);
            setLeaving(undefined);
          }}
        />
      )}
    </section>
  );
}
