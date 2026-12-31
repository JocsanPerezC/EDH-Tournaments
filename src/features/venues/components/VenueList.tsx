import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRightFromSquare, Pencil, Store, Trash2, Users } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { ShareButton } from '@/components/ui/ShareButton';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress, type Venue } from '@/domain/venues';
import { publicAppUrl } from '@/lib/publicUrl';
import { supabaseConfigured } from '@/lib/supabase/client';

export function VenueList({
  venues,
  followers = {},
  people,
  canPublish,
  busy,
  onEdit,
  onDelete,
  onPeople,
}: {
  venues: Venue[];
  /** Cuántos jugadores siguen cada sede, por id. */
  followers?: Record<string, number>;
  /** Con cuántos se comparte cada sede, por id; sin este dato no se ofrece compartir. */
  people?: Record<string, number>;
  canPublish: boolean;
  busy: boolean;
  onEdit: (venue: Venue) => void;
  onDelete: (venue: Venue) => void;
  onPeople?: (venue: Venue) => void;
}) {
  const { t, i18n } = useTranslation();
  if (!venues.length)
    return (
      <section className="app-panel events-empty">
        <Store size={42} aria-hidden />
        <h2>{t('app.venues.empty')}</h2>
        <p>{t('app.venues.intro')}</p>
      </section>
    );
  return (
    <ul className="events-cards">
      {venues.map((venue) => (
        <li className="app-panel events-section venue-card" key={venue.id}>
          {venue.imageUrl && (
            <img className="venue-card__photo" src={venue.imageUrl} alt="" loading="lazy" />
          )}
          <div className="venue-card__top">
            {!venue.imageUrl && (
              <span className="venue-card__icon" aria-hidden="true">
                <Store size={20} />
              </span>
            )}
            <div className="venue-card__name">
              <h2>
                {venue.isPublic ? <Link to={'/s/' + venue.id}>{venue.name}</Link> : venue.name}
              </h2>
              {canPublish && (
                <small>{t(venue.isPublic ? 'app.venues.public' : 'app.venues.private')}</small>
              )}
            </div>
            <div className="venue-card__tools">
              {venue.isPublic && supabaseConfigured && (
                <ShareButton
                  className="app-button app-button--quiet"
                  title={venue.name}
                  url={publicAppUrl('/s/' + venue.id)}
                />
              )}
              <ActionMenu
                label={t('app.common.optionsFor', { name: venue.name })}
                className="app-button app-button--icon app-button--quiet"
                actions={[
                  ...(venue.isPublic
                    ? [
                        {
                          label: t('app.venues.profile'),
                          icon: ArrowUpRightFromSquare,
                          to: '/s/' + venue.id,
                        },
                      ]
                    : []),
                  {
                    label: t('app.venues.edit'),
                    icon: Pencil,
                    disabled: busy,
                    onSelect: () => onEdit(venue),
                  },
                  {
                    label: t('app.venues.delete'),
                    icon: Trash2,
                    danger: true,
                    disabled: busy,
                    onSelect: () => onDelete(venue),
                  },
                ]}
              />
            </div>
          </div>
          <div className="venue-card__details">
            <p>{venueAddress(venue, foreignCountry(venue, i18n.language))}</p>
            {venue.isPublic && followers[venue.id] > 0 && (
              <p className="venue-card__followers">
                <Users size={16} aria-hidden="true" />
                {t('app.venues.followers', { count: followers[venue.id] })}
              </p>
            )}
            {/* Una privada no se puede pedir, pero sigue quien ya tenía permiso. */}
            {people && onPeople && (venue.isPublic || people[venue.id] > 0) && (
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                disabled={busy}
                onClick={() => onPeople(venue)}
              >
                {t('app.venues.sharing.people', { count: 1 + (people[venue.id] ?? 0) })}
              </Button>
            )}
          </div>
          <VenueLinks
            place={venue}
            description={
              venue.name + ', ' + venueAddress(venue, countryName(countryOf(venue), i18n.language))
            }
          />
        </li>
      ))}
    </ul>
  );
}
