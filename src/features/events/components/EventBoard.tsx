import { useId, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Info, Trophy } from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { TabList } from '@/components/ui/TabList';
import { ShareButton } from '@/components/ui/ShareButton';
import { eventStatus, type EventDetail } from '@/domain/events';
import { eventStandings } from '@/domain/eventStandings';
import { EventAbout } from '@/features/events/components/EventAbout';
import { EventState } from '@/features/events/components/EventCards';
import { EventCover } from '@/features/events/components/EventCover';
import { EventDates } from '@/features/events/components/EventDates';
import { EventLine } from '@/features/events/components/EventLine';
import { EventMoment } from '@/features/events/components/EventMoment';
import { EventResults } from '@/features/events/components/EventResults';
import { SeasonPath } from '@/features/events/components/SeasonPath';
import { SharePoints } from '@/features/events/components/SharePoints';
import { eventLink, useEventDate } from '@/features/events/eventProgress';

/** La página del evento para quien juega o la visita. Quien organiza usa `EventDesk`. */
export function EventBoard({
  event,
  busy = false,
  onReload,
}: {
  event: EventDetail;
  busy?: boolean;
  onReload?: () => void;
}) {
  const { t } = useTranslation();
  const format = useEventDate();
  const state = eventStatus(event);
  const panelId = useId();
  // La pestaña vive en la URL para conservarla al actualizar o volver de un torneo.
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const view = tab === 'standings' || tab === 'history' ? tab : 'info';
  const results = useMemo(
    () => eventStandings(event.tournaments, event.tieBreakers),
    [event.tournaments, event.tieBreakers],
  );
  const link = eventLink(event);
  const openTab = (key: string) => {
    const search = new URLSearchParams(params);
    if (key === 'info') search.delete('tab');
    else search.set('tab', key);
    setParams(search, { replace: true, preventScrollReset: true });
  };
  return (
    <>
      <EventLine event={event}>
        {onReload && <RefreshButton disabled={busy} onClick={onReload} />}
        {results.rows.length > 0 ? (
          <SharePoints event={event} results={results} link={link} />
        ) : (
          link && <ShareButton {...link} />
        )}
      </EventLine>
      <EventCover event={event}>{state !== 'active' && <EventState state={state} />}</EventCover>
      <SeasonPath event={event} results={results} managing={false} format={format} />
      <div className="page-zone page-zone--tabs">
        <TabList
          id={panelId}
          label={event.name}
          value={view}
          onChange={openTab}
          tabs={[
            { key: 'info', label: t('app.events.info'), icon: Info },
            { key: 'standings', label: t('app.events.ranking'), icon: Trophy },
            { key: 'history', label: t('app.events.dates'), icon: CalendarDays },
          ]}
        />
      </div>
      <div
        className="events-section"
        id={panelId}
        role="tabpanel"
        aria-labelledby={panelId + '-' + view}
      >
        {view === 'info' ? (
          <>
            <EventMoment
              event={event}
              results={results}
              managing={false}
              busy={busy}
              format={format}
              onStandings={() => openTab('standings')}
            />
            <EventAbout event={event} />
          </>
        ) : view === 'history' ? (
          <EventDates {...{ event, results, busy, format }} />
        ) : (
          <EventResults {...{ event, results, format }} />
        )}
      </div>
    </>
  );
}
