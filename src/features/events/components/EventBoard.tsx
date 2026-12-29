import { useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History, Info, Trophy } from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { TabList } from '@/components/ui/TabList';
import { ShareButton } from '@/components/ui/ShareButton';
import {
  eventStatus,
  eventTime,
  hasStarted,
  upcomingDates,
  type EventDetail,
} from '@/domain/events';
import { eventStandings } from '@/domain/eventStandings';
import { EventAbout } from '@/features/events/components/EventAbout';
import { EventState } from '@/features/events/components/EventCards';
import { EventHistory } from '@/features/events/components/EventHistory';
import { EventHero } from '@/features/events/components/EventHero';
import { EventMoment } from '@/features/events/components/EventMoment';
import { EventResults } from '@/features/events/components/EventResults';
import { SeasonPath } from '@/features/events/components/SeasonPath';
import { SharePoints } from '@/features/events/components/SharePoints';
import { eventLink, useEventDate, useProgress } from '@/features/events/eventProgress';

/** La página del evento para quien juega o la visita. Quien organiza usa `EventDesk`. */
export function EventBoard({
  event,
  busy = false,
  onReload,
  back,
}: {
  event: EventDetail;
  busy?: boolean;
  onReload?: () => void;
  back?: { to: string; label: string };
}) {
  const { t } = useTranslation();
  const format = useEventDate();
  const [limit, setLimit] = useState(6);
  const panelId = useId();
  // La pestaña vive en la URL para conservarla al actualizar o volver de un torneo.
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const view = tab === 'standings' || tab === 'history' ? tab : 'info';
  const dates = upcomingDates(event, limit + 1 + event.activeDates.length).filter(
    (d) => !event.activeDates.includes(d),
  );
  const results = useMemo(() => eventStandings(event.tournaments), [event.tournaments]);
  const progress = useProgress(event);
  const link = eventLink(event);
  const openTab = (key: string) => {
    const search = new URLSearchParams(params);
    if (key === 'info') search.delete('tab');
    else search.set('tab', key);
    setParams(search, { replace: true, preventScrollReset: true });
  };
  const pending = event.tournaments.filter((t) => t.status === 'activo' && !hasStarted(t));
  const calendar = [...pending.map((edition) => edition.eventDate!), ...dates.slice(0, limit)];
  return (
    <>
      <div className="event-top">
        <EventHero
          event={event}
          back={back}
          status={<EventState state={eventStatus(event)} />}
          actions={
            <>
              {results.rows.length > 0 ? (
                <SharePoints event={event} results={results} link={link} />
              ) : (
                link && <ShareButton {...link} />
              )}
              {onReload && <RefreshButton disabled={busy} onClick={onReload} />}
            </>
          }
        />
        <EventMoment
          event={event}
          results={results}
          managing={false}
          busy={busy}
          format={format}
          onStandings={() => openTab('standings')}
        />
      </div>
      <SeasonPath
        event={event}
        results={results}
        managing={false}
        format={format}
        progress={progress}
      />

      <TabList
        id={panelId}
        label={event.name}
        value={view}
        onChange={openTab}
        tabs={[
          { key: 'info', label: t('app.events.info'), icon: Info },
          { key: 'standings', label: t('app.events.ranking'), icon: Trophy },
          { key: 'history', label: t('app.events.past'), icon: History },
        ]}
      />
      <div
        className="events-section"
        id={panelId}
        role="tabpanel"
        aria-labelledby={panelId + '-' + view}
      >
        {view === 'info' ? (
          <>
            <EventAbout event={event} />
            {(event.status !== 'ended' || calendar.length > 0) && (
              <section className="app-panel events-section">
                <h2>{t('app.events.calendar')}</h2>
                {calendar.length ? (
                  <ul>
                    {calendar.map((date) => (
                      <li className="events-row" key={date}>
                        <time dateTime={date}>
                          <strong>{format(date)}</strong> · {eventTime(event, date)}
                        </time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t('app.events.noDates')}</p>
                )}
                {dates.length > limit && (
                  <Button
                    className="app-button app-button--secondary"
                    variant="outline"
                    onClick={() => setLimit((n) => n + 6)}
                  >
                    {t('app.events.more')}
                  </Button>
                )}
              </section>
            )}
          </>
        ) : view === 'history' ? (
          <EventHistory {...{ event, results, format }} />
        ) : (
          <EventResults {...{ event, results, format }} />
        )}
      </div>
    </>
  );
}
