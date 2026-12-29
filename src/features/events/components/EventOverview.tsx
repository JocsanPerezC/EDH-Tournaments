import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, Trophy } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { ShareButton } from '@/components/ui/ShareButton';
import type { eventStandings } from '@/domain/eventStandings';
import { eventStatus, type EventDetail, type EventDraft } from '@/domain/events';
import { EventAbout } from '@/features/events/components/EventAbout';
import { EventState } from '@/features/events/components/EventCards';
import { EventHero } from '@/features/events/components/EventHero';
import { EventMoment } from '@/features/events/components/EventMoment';
import { SeasonPath } from '@/features/events/components/SeasonPath';
import { eventLink, useProgress } from '@/features/events/eventProgress';

/** Resumen del evento para quien organiza: qué toca ahora, cómo va y quién va ganando. */
export function EventOverview({
  event,
  results,
  busy,
  format,
  onChange,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  busy: boolean;
  format: (date: string) => string;
  onChange: (draft: EventDraft) => Promise<void>;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const progress = useProgress(event);
  const link = eventLink(event);
  const base = '/eventos/' + event.id;
  const state = eventStatus(event);
  const leaders = results.rows.slice(0, 3);
  return (
    <>
      <div className="event-top">
        <EventHero
          event={event}
          status={
            <>
              <EventState state={state} />
              <span>{t('app.eventFields.' + event.visibility)}</span>
            </>
          }
          actions={
            <>
              {link && <ShareButton {...link} />}
              {event.visibility !== 'private' && (
                <Link
                  className="app-button app-button--secondary event-hero__preview"
                  to={'/e/' + event.id}
                  target="_blank"
                  // Página propia: así la pestaña nueva puede ofrecer «Cerrar pestaña».
                  rel="opener"
                  aria-label={t('app.events.preview')}
                  title={t('app.events.preview')}
                >
                  <Eye size={18} aria-hidden="true" />
                  <span>{t('app.events.preview')}</span>
                </Link>
              )}
            </>
          }
        />
        <EventMoment
          event={event}
          results={results}
          managing
          busy={busy}
          format={format}
          onResume={() => void onChange({ ...event, status: 'active' })}
          onStandings={() => navigate(base + '/clasificacion')}
        />
      </div>
      <SeasonPath
        event={event}
        results={results}
        managing
        format={format}
        progress={progress}
        datesLink={base + '/fechas'}
      />
      <div className={leaders.length ? 'event-top' : 'events-section'}>
        <EventAbout event={event} />
        {leaders.length > 0 && (
          <section className="app-panel event-leaders">
            <div className="events-heading">
              <h2>{t('app.events.' + (state === 'ended' ? 'podium' : 'leading'))}</h2>
              <span>{t('app.events.tournamentCount', { count: results.played.length })}</span>
            </div>
            <ol>
              {leaders.map(({ player, rank, points }) => (
                <li key={player.id}>
                  <b className={rank === 1 ? 'is-first' : undefined}>{rank}</b>
                  <Avatar name={player.name} src={player.avatarUrl} className="event-face" />
                  <span>{player.name}</span>
                  <b>{t('app.events.points', { count: points })}</b>
                </li>
              ))}
            </ol>
            <Link className="app-button app-button--secondary" to={base + '/clasificacion'}>
              <Trophy size={16} aria-hidden="true" />
              {t('app.events.seeStandings')}
            </Link>
          </section>
        )}
      </div>
    </>
  );
}
