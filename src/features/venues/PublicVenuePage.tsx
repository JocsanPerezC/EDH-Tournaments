import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CalendarDays, Store, Trophy } from 'lucide-react';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { ShareButton } from '@/components/ui/ShareButton';
import { Button } from '@/components/ui/button';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { eventStatus, eventTime, upcomingDates } from '@/domain/events';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress, type PublicVenue, type VenueTournament } from '@/domain/venues';
import { supabaseConfigured } from '@/lib/supabase/client';
import { publicAppUrl } from '@/lib/publicUrl';

export function PublicVenuePage({ venue }: { venue: PublicVenue }) {
  const { t, i18n } = useTranslation();
  const [limit, setLimit] = useState(6);
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const next = venue.events
    .flatMap((event) => {
      if (event.visibility !== 'public' || eventStatus(event) !== 'active') return [];
      const [day] = upcomingDates(event, 1);
      return day ? [{ event, day, time: eventTime(event, day) }] : [];
    })
    .sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time));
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
      <header className="app-panel events-banner">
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
        <div className="events-summary">
          <div className="events-actions">
            <Store aria-hidden size={22} />
            <h1>{venue.name}</h1>
          </div>
          <p>{address}</p>
        </div>
        <div className="events-when">
          <VenueLinks place={venue} description={venue.name + ', ' + directions} />
          {supabaseConfigured && (
            <ShareButton title={venue.name} url={publicAppUrl('/s/' + venue.id)} />
          )}
        </div>
      </header>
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
        {!next.length ? (
          <p>{t('app.venues.noUpcoming')}</p>
        ) : (
          <ul>
            {next.map(({ event, day, time }) => (
              <li className="events-row" key={event.id}>
                <div>
                  <h3>{event.name}</h3>
                  <p>
                    <time dateTime={day}>{date.format(new Date(day))}</time> · {time} ·{' '}
                    {event.format}
                    {event.price ? ' · ' + event.price : ''}
                  </p>
                </div>
                <Link className="events-link" to={'/e/' + event.id}>
                  {t('app.events.backToEvent')}
                </Link>
              </li>
            ))}
          </ul>
        )}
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
