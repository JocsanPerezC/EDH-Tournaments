import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CompanionLink } from '@/components/tournament/CompanionLink';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import type { EventSeries } from '@/domain/events';
import { venueAddress } from '@/domain/venues';
import { EventCover } from '@/features/events/components/EventCover';

/** Qué es el evento: cartel, cuándo y dónde se juega, descripción y reglas. */
export function EventAbout({
  event,
  children,
}: {
  event: EventSeries;
  /** El estado o la visibilidad, solo si no son los normales. */
  children?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const location = [event.venue, venueAddress(event, countryName(countryOf(event), i18n.language))]
    .filter(Boolean)
    .join(', ');
  return (
    <section className="app-panel events-section">
      <h2>{t('app.events.about')}</h2>
      <EventCover event={event}>{children}</EventCover>
      {event.information && <p className="whitespace-pre-wrap">{event.information}</p>}
      <TournamentRuleTags tournament={event} />
      <CompanionLink url={event.companionUrl} />
      <div className="event-place">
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
    </section>
  );
}
