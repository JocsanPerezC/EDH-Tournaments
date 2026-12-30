import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Trophy } from 'lucide-react';
import { PageLine } from '@/components/layout/PageLine';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { ShareButton } from '@/components/ui/ShareButton';
import { Button } from '@/components/ui/button';
import { FollowVenueButton } from '@/components/venues/FollowVenueButton';
import type { VenueFollows } from '@/components/venues/useVenueFollows';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { VenueUpcoming } from '@/components/venues/VenueUpcoming';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress, type PublicVenue, type VenueTournament } from '@/domain/venues';
import { supabaseConfigured } from '@/lib/supabase/client';
import { publicAppUrl } from '@/lib/publicUrl';

export function PublicVenuePage({
  venue,
  follows,
}: {
  venue: PublicVenue;
  /** Falta si quien mira no puede seguir sedes: solo lo hace quien juega. */
  follows?: VenueFollows;
}) {
  const { t, i18n } = useTranslation();
  const [limit, setLimit] = useState(6);
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const ordered = [...venue.tournaments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const active = ordered.filter((item) => item.status === 'activo');
  const past = ordered.filter((item) => item.status === 'finalizado');
  const address = venueAddress(venue, foreignCountry(venue, i18n.language));
  const directions = venueAddress(venue, countryName(countryOf(venue), i18n.language));

  function row(item: VenueTournament) {
    const stamp = item.eventDate
      ? date.format(new Date(item.eventDate))
      : new Date(item.createdAt).toLocaleDateString(i18n.language, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
    return (
      <li key={item.id} className="events-row">
        <div>
          <h3>{item.name}</h3>
          <p>
            {stamp} · {item.format} · {t('app.events.players', { count: item.players })}
          </p>
        </div>
        {supabaseConfigured && (
          <PublicTournamentLink className="events-link" to={'/t/' + item.publicSlug}>
            {t(item.status === 'finalizado' ? 'app.events.details' : 'app.tournament.publicView')}
          </PublicTournamentLink>
        )}
      </li>
    );
  }

  return (
    <article className="events-page venue-profile">
      <PageLine
        className="public-line"
        image={
          venue.imageUrl && (
            <a
              className="public-line__image"
              href={venue.imageUrl}
              target="_blank"
              rel="noreferrer"
            >
              <img src={venue.imageUrl} alt={t('app.venues.imageAlt', { name: venue.name })} />
            </a>
          )
        }
        title={<h1>{venue.name}</h1>}
        side={
          (follows || supabaseConfigured) && (
            <>
              {follows && <FollowVenueButton venue={venue} follows={follows} primary />}
              {supabaseConfigured && (
                <ShareButton
                  // Junto a «Seguir», que es lo principal, va sin relleno.
                  className={'app-button app-button--' + (follows ? 'secondary' : 'primary')}
                  title={venue.name}
                  url={publicAppUrl('/s/' + venue.id)}
                />
              )}
            </>
          )
        }
      >
        <span>{address}</span>
        <div className="public-line__links">
          <VenueLinks place={venue} description={venue.name + ', ' + directions} />
        </div>
      </PageLine>
      {active.length > 0 && (
        <section className="app-panel events-section">
          <h2 className="events-actions">
            <Trophy aria-hidden size={20} />
            {t('app.venues.current')}
          </h2>
          <ul>{active.map(row)}</ul>
        </section>
      )}
      <section className="app-panel events-section">
        <h2 className="events-actions">
          <CalendarDays aria-hidden size={20} />
          {t('app.venues.upcoming')}
        </h2>
        <VenueUpcoming venue={venue} />
      </section>
      <section className="app-panel events-section">
        <h2>{t('app.venues.history')}</h2>
        {past.length ? (
          <ul>{past.slice(0, limit).map(row)}</ul>
        ) : (
          <p>{t('app.venues.noHistory')}</p>
        )}
        {past.length > limit && (
          <Button
            className="app-button app-button--secondary"
            variant="outline"
            onClick={() => setLimit((n) => n + 6)}
          >
            {t('app.venues.more')}
          </Button>
        )}
      </section>
    </article>
  );
}
