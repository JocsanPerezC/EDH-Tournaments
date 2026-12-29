import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { eventStatus, eventTime, upcomingDates } from '@/domain/events';
import type { PublicVenue } from '@/domain/venues';

/** La próxima fecha de cada evento público de una sede, de la más cercana a la más lejana. */
export function VenueUpcoming({
  venue,
  limit,
  heading: Heading = 'h3',
}: {
  venue: PublicVenue;
  limit?: number;
  heading?: 'h3' | 'h4';
}) {
  const { t, i18n } = useTranslation();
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
  if (!next.length) return <p>{t('app.venues.noUpcoming')}</p>;
  return (
    <ul>
      {next.slice(0, limit).map(({ event, day, time }) => (
        <li className="events-row" key={event.id}>
          <div>
            <Heading>{event.name}</Heading>
            <p>
              <time dateTime={day}>{date.format(new Date(day))}</time> · {time} · {event.format}
              {event.price ? ' · ' + event.price : ''}
            </p>
          </div>
          <Link className="events-link" to={'/e/' + event.id}>
            {t('app.events.backToEvent')}
          </Link>
        </li>
      ))}
    </ul>
  );
}
