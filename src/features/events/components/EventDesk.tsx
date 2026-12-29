import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { NavigationLink } from '@/components/layout/AuthenticatedShell';
import { eventNavigation } from '@/components/layout/eventNavigation';
import { OrganizerStatisticsLedger } from '@/components/statistics/OrganizerStatisticsLedger';
import { eventStandings } from '@/domain/eventStandings';
import type { EventDetail, EventDraft } from '@/domain/events';
import { EventDates } from '@/features/events/components/EventDates';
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
  section?: Exclude<EventSection, 'editar'>;
  busy: boolean;
  /** Sin sidebar (en la demo), las secciones van arriba de la página. */
  sidebar?: boolean;
  onChange: (draft: EventDraft, date?: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const format = useEventDate();
  const results = useMemo(() => eventStandings(event.tournaments), [event.tournaments]);
  // En computadora, volver está en el sidebar.
  const back = { to: '/eventos', label: t('app.events.mine'), narrowOnly: sidebar };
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
        <EventOverview {...{ event, results, busy, format, back, onChange }} />
      ) : (
        <>
          <Link
            className={
              'app-button app-button--secondary event-back' + (sidebar ? ' is-narrow-only' : '')
            }
            to={back.to}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {back.label}
          </Link>
          <header className="event-section-header">
            <div>
              <p>{event.name}</p>
              <h1>{t(titles[section])}</h1>
            </div>
            {section === 'fechas' && <Progress event={event} />}
            {section === 'clasificacion' && results.rows.length > 0 && (
              <SharePoints event={event} results={results} link={eventLink(event)} />
            )}
          </header>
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
            <EventSettings {...{ event, busy, format, onChange, onDelete }} />
          )}
        </>
      )}
    </>
  );
}

function Progress({ event }: { event: EventDetail }) {
  const { t } = useTranslation();
  if (!event.target)
    return <p className="event-progress">{t('app.events.played', { count: event.completed })}</p>;
  const label = t('app.events.playedCount');
  const value = t('app.events.playedOf', { count: event.completed, target: event.target });
  return (
    <div className="event-progress">
      <span aria-hidden="true">
        <span>{label}</span>
        <span>{value}</span>
      </span>
      <progress
        max={event.target}
        value={Math.min(event.completed, event.target)}
        aria-label={label + ': ' + value}
      />
    </div>
  );
}
