import { useState } from 'react';
import type { VenueFollows } from '@/components/venues/useVenueFollows';
import { EventExplorer } from '@/features/events/components/EventExplorer';
import { EventForm } from '@/features/events/components/EventForm';
import { SimilarVenues } from '@/components/venues/SimilarVenues';
import { VenueForm } from '@/components/venues/VenueForm';
import { VenuePermissionForm } from '@/components/venues/VenuePermissionForm';
import { SharedVenues } from '@/features/venues/components/SharedVenues';
import { VenueList } from '@/features/venues/components/VenueList';
import { VenuePeople } from '@/features/venues/components/VenuePeople';
import { VenueRequests } from '@/features/venues/components/VenueRequests';
import { PublicVenuePage } from '@/features/venues/PublicVenuePage';
import { EventBoard } from '@/features/events/components/EventBoard';
import { EventDesk } from '@/features/events/components/EventDesk';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import {
  showcaseEvents,
  showcasePermissions,
  showcaseShared,
  showcaseSimilar,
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
  const [people, setPeople] = useState(false);
  return (
    <ShowcaseSection
      id="venues"
      titleKey="app.showcase.venues"
      sources={[
        'VenueList, SharedVenues, VenueRequests, VenuePeople · src/features/venues/components/',
        'PublicVenuePage · src/features/venues/PublicVenuePage.tsx',
        'VenueForm, SimilarVenues, VenuePermissionForm · src/components/venues/',
      ]}
    >
      <Variant label="VenueRequests, VenueList, SharedVenues">
        <div className="events-page">
          <VenueRequests
            requests={showcasePermissions.filter(({ status }) => status === 'pending')}
            busy={false}
            onAnswer={noop}
          />
          <VenueList
            venues={showcaseVenues}
            followers={{ [showcaseVenues[0].id]: 37 }}
            people={{ [showcaseVenues[0].id]: 1 }}
            canPublish
            busy={false}
            onEdit={noop}
            onDelete={noop}
            onPeople={() => setPeople(true)}
          />
          <SharedVenues venues={showcaseShared} busy={false} onLeave={noop} />
          {people && (
            <VenuePeople
              venue={showcaseVenues[0]}
              people={showcasePermissions.filter(({ status }) => status === 'accepted')}
              busy={false}
              me={{ nickname: 'Dana' }}
              onRevoke={noop}
              onClose={() => setPeople(false)}
            />
          )}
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
      <Variant label="SimilarVenues, VenuePermissionForm">
        <div className="app-panel venue-dialog venue-form">
          <SimilarVenues venues={showcaseSimilar} onAsk={noop} onDiscard={noop} />
          <VenuePermissionForm venue={showcaseSimilar[0]} onBack={noop} onSent={noop} />
        </div>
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
