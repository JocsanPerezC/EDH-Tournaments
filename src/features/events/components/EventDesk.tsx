import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { NavigationLink } from '@/components/layout/AuthenticatedShell';
import { eventNavigation } from '@/components/layout/eventNavigation';
import { OrganizerStatisticsLedger } from '@/components/statistics/OrganizerStatisticsLedger';
import { eventStandings } from '@/domain/eventStandings';
import type { EventDetail, EventDraft } from '@/domain/events';
import type { ImageChange } from '@/components/ui/ImageField';
import { EventDates } from '@/features/events/components/EventDates';
import { EventLine } from '@/features/events/components/EventLine';
import { EventOverview } from '@/features/events/components/EventOverview';
import { EventResults } from '@/features/events/components/EventResults';
import { EventSettings } from '@/features/events/components/EventSettings';
import { SharePoints } from '@/features/events/components/SharePoints';
import { eventLink, useEventDate } from '@/features/events/eventProgress';
import type { EventSection } from '@/features/events/eventSections';

const titles = {
  fechas: 'app.events.dates',
  clasificacion: 'app.shell.standings',
  estadisticas: 'app.shell.statistics',
  configuracion: 'app.shell.settings',
} as const;

/** Un evento visto por quien lo organiza. Sus secciones están en el sidebar (`eventNavigation`). */
export function EventDesk({
  event,
  section,
  busy,
  sidebar = true,
  onChange,
  onDelete,
}: {
  event: EventDetail;
  section?: EventSection;
  busy: boolean;
  /** Sin sidebar (en la demo), las secciones van arriba de la página. */
  sidebar?: boolean;
  /** Resuelve a `true` si se guardó. */
  onChange: (draft: EventDraft, date?: string, image?: ImageChange) => Promise<boolean>;
  onDelete: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const format = useEventDate();
  const results = useMemo(
    () => eventStandings(event.tournaments, event.tieBreakers),
    [event.tournaments, event.tieBreakers],
  );
  return (
    <>
      {!sidebar && (
        <nav className="event-sections" aria-label={t('app.shell.eventNavigation')}>
          {eventNavigation(event.id).map((item) => (
            <NavigationLink key={item.to} item={item} />
          ))}
        </nav>
      )}
      {!section ? (
        <EventOverview {...{ event, results, busy, format, onChange }} />
      ) : (
        <>
          <EventLine event={event} section={t(titles[section])}>
            {section === 'clasificacion' && results.rows.length > 0 && (
              <SharePoints event={event} results={results} link={eventLink(event)} />
            )}
          </EventLine>
          {section === 'fechas' && (
            <EventDates
              {...{ event, results, busy, format }}
              onCancel={(d) => onChange(event, d)}
            />
          )}
          {section === 'clasificacion' && <EventResults {...{ event, results, format }} />}
          {section === 'estadisticas' && (
            <div className="player-statistics organizer-statistics">
              <OrganizerStatisticsLedger tournaments={event.tournaments} />
            </div>
          )}
          {section === 'configuracion' && (
            <EventSettings {...{ event, busy, onChange, onDelete }} />
          )}
        </>
      )}
    </>
  );
}
