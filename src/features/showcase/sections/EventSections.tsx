import { useState } from 'react';
import type { VenueFollows } from '@/components/venues/useVenueFollows';
import { EventExplorer } from '@/features/events/components/EventExplorer';
import { EventForm } from '@/features/events/components/EventForm';
import { VenueForm } from '@/components/venues/VenueForm';
import { VenueList } from '@/features/venues/VenuesPage';
import { PublicVenuePage } from '@/features/venues/PublicVenuePage';
import { EventBoard } from '@/features/events/components/EventBoard';
import { EventDesk } from '@/features/events/components/EventDesk';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import {
  showcaseEvents,
  showcaseVenues,
  showcaseEventDetail,
  showcasePublicTournaments,
} from '@/features/showcase/fixtures/events';
import { noop } from '@/features/showcase/sections/noop';

/** Sigue la segunda sede de ejemplo; los botones funcionan, sin guardar nada. */
function useShowcaseFollows(): VenueFollows {
  const [venues, setVenues] = useState(showcaseVenues.slice(1));
  return {
    venues,
    toggle: (venue) =>
      setVenues((items) =>
        items.includes(venue) ? items.filter((item) => item !== venue) : [venue, ...items],
      ),
  };
}

export function EventsSection() {
  const follows = useShowcaseFollows();
  return (
    <ShowcaseSection
      id="events"
      titleKey="app.showcase.events"
      sources={[
        'EventExplorer, EventForm, EventBoard, EventDesk · src/features/events/components/',
      ]}
    >
      <Variant label="EventExplorer">
        <EventExplorer
          events={showcaseEvents}
          venues={showcaseVenues}
          tournaments={showcasePublicTournaments}
          follows={follows}
        />
      </Variant>
      <Variant label="EventBoard">
        <div className="events-page">
          <EventBoard event={showcaseEventDetail} />
        </div>
      </Variant>
      {([undefined, 'fechas', 'configuracion'] as const).map((section) => (
        <Variant key={section ?? 'resumen'} label={`EventDesk · ${section ?? 'resumen'}`}>
          <div className="events-page">
            <EventDesk
              event={showcaseEventDetail}
              section={section}
              busy={false}
              onChange={() => Promise.resolve(true)}
              onDelete={() => Promise.resolve()}
            />
          </div>
        </Variant>
      ))}
      <Variant label="EventForm">
        <EventForm
          initial={showcaseEvents[0]}
          canPublish
          venues={showcaseVenues}
          busy={false}
          onCancel={noop}
          onSave={() => Promise.resolve()}
        />
      </Variant>
    </ShowcaseSection>
  );
}

export function VenuesSection() {
  const follows = useShowcaseFollows();
  return (
    <ShowcaseSection
      id="venues"
      titleKey="app.showcase.venues"
      sources={[
        'VenueList · src/features/venues/VenuesPage.tsx',
        'PublicVenuePage · src/features/venues/PublicVenuePage.tsx',
        'VenueForm · src/components/venues/',
      ]}
    >
      <Variant label="VenueList">
        <div className="events-page">
          <VenueList
            venues={showcaseVenues}
            followers={{ [showcaseVenues[0].id]: 37 }}
            canPublish
            busy={false}
            onEdit={noop}
            onDelete={noop}
          />
        </div>
      </Variant>
      <Variant label="PublicVenuePage">
        <PublicVenuePage
          follows={follows}
          venue={{
            ...showcaseVenues[0],
            events: showcaseEvents.filter((event) => event.venueId === showcaseVenues[0].id),
            tournaments: showcaseEventDetail.tournaments.map((item) => ({
              ...item,
              players: item.players.length,
            })),
          }}
        />
      </Variant>
      <Variant label="VenueForm">
        <div className="app-panel venue-dialog">
          <VenueForm
            canPublish
            initial={showcaseVenues[0]}
            busy={false}
            onCancel={noop}
            onSave={() => Promise.resolve()}
          />
        </div>
      </Variant>
    </ShowcaseSection>
  );
}
