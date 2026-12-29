import { useTranslation } from 'react-i18next';
import { CalendarDays, MapPin } from 'lucide-react';
import { CompanionLink } from '@/components/tournament/CompanionLink';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import type { EventSeries } from '@/domain/events';
import { venueAddress } from '@/domain/venues';
import { useEventDate, useSchedule } from '@/features/events/eventProgress';

/** Qué es el evento: descripción, reglas, cuándo y dónde se juega. */
export function EventAbout({ event }: { event: EventSeries }) {
  const { t, i18n } = useTranslation();
  const format = useEventDate();
  const { days, frequency } = useSchedule(event);
  const location = [event.venue, venueAddress(event, countryName(countryOf(event), i18n.language))]
    .filter(Boolean)
    .join(', ');
  return (
    <section className="app-panel events-section">
      <h2>{t('app.events.about')}</h2>
      {event.information && <p className="whitespace-pre-wrap">{event.information}</p>}
      <TournamentRuleTags tournament={event} />
      <CompanionLink url={event.companionUrl} />
      <div className="events-details">
        <div className="events-fact">
          <span className="venue-card__icon" aria-hidden="true">
            <CalendarDays size={20} />
          </span>
          <div>
            <h3>{t('app.events.when')}</h3>
            <strong className="events-weekdays">
              {(days || frequency) + ' · ' + event.startTime}
            </strong>
            {days && <span>{frequency}</span>}
            {event.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
              <span>{t('app.events.zone', { zone: event.timeZone.replaceAll('_', ' ') })}</span>
            )}
            {event.endsOn && <span>{t('app.events.until', { date: format(event.endsOn) })}</span>}
          </div>
        </div>
        <div className="events-fact">
          <span className="venue-card__icon" aria-hidden="true">
            <MapPin size={20} />
          </span>
          <div>
            <h3>{t('app.events.where')}</h3>
            <strong>{event.venue}</strong>
            <span>{venueAddress(event, foreignCountry(event, i18n.language))}</span>
            {(event.venuePublic !== false || event.venueId) && (
              <VenueLinks
                place={event}
                description={location}
                profile={event.venuePublic && event.venueId ? '/s/' + event.venueId : undefined}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
