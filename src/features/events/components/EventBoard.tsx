import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRight,
  CalendarDays,
  Pause,
  Pencil,
  Play,
  Flag,
  History,
  Info,
  Trophy,
  Trash2,
  ArrowUpRightFromSquare,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { venueAddress } from '@/domain/venues';
import { TabList } from '@/components/ui/TabList';
import { ShareButton } from '@/components/ui/ShareButton';
import { primary } from '@/components/ui/classes';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import {
  eventStatus,
  eventTime,
  upcomingDates,
  type EventDetail,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import type { Tournament } from '@/domain/types';
import { publicAppUrl } from '@/lib/publicUrl';
import { supabaseConfigured } from '@/lib/supabase/client';
import { EventResults } from '@/features/events/components/EventResults';

function useEventDate() {
  const { i18n } = useTranslation();
  const formatter = new Intl.DateTimeFormat(i18n.language, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (date: string) => formatter.format(new Date(date));
}
function EventState({ state }: { state: string }) {
  const { t } = useTranslation();
  return <span className={'events-state is-' + state}>{t('app.events.' + state)}</span>;
}
function Progress({ event }: { event: EventSeries }) {
  const { t } = useTranslation();
  return (
    <span>
      {event.target
        ? t('app.events.progress', { count: event.completed, target: event.target })
        : t('app.events.played', { count: event.completed })}
    </span>
  );
}

export function EventCards({ events }: { events: EventSeries[] }) {
  const { t } = useTranslation();
  const format = useEventDate();
  if (!events.length)
    return (
      <section className="app-panel events-empty">
        <CalendarDays aria-hidden size={42} />
        <h2>{t('app.events.noEvents')}</h2>
        <p>{t('app.events.intro')}</p>
      </section>
    );
  const cards = events
    .map((event) => ({ event, next: upcomingDates(event, 1)[0] }))
    .sort((a, b) => (a.next ?? 'z').localeCompare(b.next ?? 'z'));
  return (
    <ul className="events-cards">
      {cards.map(({ event, next }) => (
        <li key={event.id}>
          <Link className="app-panel events-card" to={'/eventos/' + event.id}>
            {event.imageUrl && (
              <img className="event-cover" src={event.imageUrl} alt="" loading="lazy" />
            )}
            <div className="events-heading">
              <EventState state={eventStatus(event)} />
              <ArrowUpRight aria-hidden />
            </div>
            <h2>{event.name}</h2>
            <p>
              {event.venue} · {event.format}
            </p>
            <strong>
              <CalendarDays size={18} aria-hidden />
              {next ? format(next) + ' · ' + eventTime(event, next) : t('app.events.noDates')}
            </strong>
            <Progress event={event} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  event: EventDetail;
  busy: boolean;
  onEdit: () => void;
  onChange?: (draft: EventDraft, date?: string) => Promise<void>;
  onDelete?: () => Promise<void>;
};
const hasStarted = (edition: Tournament) =>
  edition.rounds.some((round) => round.status !== 'borrador' || round.startedAt);
const secondary = 'app-button app-button--secondary';
export function EventBoard({ event, busy, onEdit, onChange, onDelete }: Props) {
  const { t, i18n } = useTranslation();
  const format = useEventDate();
  const [limit, setLimit] = useState(6);
  const panelId = useId();
  // La pestaña vive en la URL para conservarla al actualizar o volver de un torneo.
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const view = tab === 'standings' || tab === 'history' ? tab : 'info';
  const [confirmation, confirm] = useState<string>();
  const active = event.tournaments.filter((t) => t.status === 'activo');
  const dates = upcomingDates(event, limit + 1 + event.activeDates.length).filter(
    (d) => !event.activeDates.includes(d),
  );
  const next = dates[0];
  const state = eventStatus(event);
  const paused = state === 'paused';
  const end = confirmation === 'end';
  const removing = confirmation === 'delete';
  const confirmKey = removing ? 'remove' : end ? 'end' : 'cancelDate';
  const location = [event.venue, venueAddress(event)].filter(Boolean).join(', ');
  const place = [event.venue, event.canton].filter(Boolean).join(', ');
  const path = '/e/' + event.id;
  // La semana empieza el lunes, como en el formulario.
  const weekOrder = [...event.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const weekdayNames = weekOrder.map((d) =>
    new Date(Date.UTC(2023, 0, d + 1)).toLocaleDateString(i18n.language, {
      weekday: 'long',
      timeZone: 'UTC',
    }),
  );
  const cancelButton = (date: string) =>
    onChange && (
      <Button
        variant="outline"
        disabled={busy}
        className={secondary}
        aria-label={t('app.events.cancelDate') + ' · ' + format(date)}
        onClick={() => confirm(date)}
      >
        {t('app.events.cancelDate')}
      </Button>
    );
  // Una jornada de hoy sin empezar todavía se puede cancelar.
  const pending = active.filter((edition) => !hasStarted(edition));
  const calendar = [...pending.map((edition) => edition.eventDate!), ...dates.slice(0, limit)];
  return (
    <>
      <section className="app-panel events-banner">
        <div className="events-summary">
          <div className="events-actions">
            <EventState state={state} />
            {onChange && <span>{t('app.eventFields.' + event.visibility)}</span>}
            <Progress event={event} />
          </div>
          <h1>{event.name}</h1>
          <strong>
            {event.format} ·{' '}
            {t('app.events.capacity', { count: event.plannedRounds, players: event.maxPlayers })}
            {event.price ? ' · ' + event.price : ''}
          </strong>
          {event.imageUrl && (
            <a className="event-poster" href={event.imageUrl} target="_blank" rel="noreferrer">
              <img src={event.imageUrl} alt={t('app.events.imageAlt', { name: event.name })} />
            </a>
          )}
          {event.visibility !== 'private' && (
            <div className="events-actions">
              {onChange && (
                <Link to={path} className={secondary}>
                  <ArrowUpRightFromSquare size={16} aria-hidden />
                  {t('app.events.preview')}
                </Link>
              )}
              {supabaseConfigured && <ShareButton title={event.name} url={publicAppUrl(path)} />}
            </div>
          )}
        </div>
        <div className="events-when">
          <h2>{t('app.events.' + (active.length ? 'current' : next ? 'next' : 'noDates'))}</h2>
          {active.map((edition) => {
            const started = hasStarted(edition);
            return (
              <div className="events-today" key={edition.id}>
                <EditionNumber number={edition.eventNumber} total={event.target} />
                <h3>{edition.name}</h3>
                <strong>
                  {format(edition.eventDate!)} · {eventTime(event, edition.eventDate!)}
                </strong>
                <p>
                  {t(started ? 'app.events.active' : 'app.events.pending')} ·{' '}
                  {t('app.events.players', { count: edition.players.length })}
                </p>
                <span>{place}</span>
                <div className="events-actions">
                  {onChange ? (
                    <Link className={primary} to={'/tournaments/' + edition.id}>
                      {t('app.events.play')}
                    </Link>
                  ) : (
                    <>
                      {edition.isPublic && supabaseConfigured && (
                        <Link className={secondary} to={'/t/' + edition.publicSlug}>
                          {t('app.tournament.publicView')}
                        </Link>
                      )}
                      {!started && supabaseConfigured && (
                        <Link className={primary} to="/unirse">
                          {t('app.events.join')}
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {!active.length && (
            <>
              {next && <strong>{format(next) + ' · ' + eventTime(event, next)}</strong>}
              <span>{place}</span>
            </>
          )}
        </div>
      </section>

      <TabList
        id={panelId}
        label={event.name}
        value={view}
        onChange={(key) => {
          const search = new URLSearchParams(params);
          if (key === 'info') search.delete('tab');
          else search.set('tab', key);
          setParams(search, { replace: true, preventScrollReset: true });
        }}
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
            <section className="app-panel events-section">
              <h2>{t('app.events.about')}</h2>
              {event.information && <p className="whitespace-pre-wrap">{event.information}</p>}
              <TournamentRuleTags tournament={event} />
              <div className="events-details">
                <div>
                  <strong>
                    {t('app.events.schedule', {
                      frequency: t('app.eventFields.' + event.frequency),
                      time: event.startTime,
                    })}
                  </strong>
                  {weekdayNames.length > 0 && (
                    <span className="events-weekdays">{weekdayNames.join(' · ')}</span>
                  )}
                  {event.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
                    <span>
                      {t('app.events.zone', { zone: event.timeZone.replaceAll('_', ' ') })}
                    </span>
                  )}
                  {event.endsOn && (
                    <span>{t('app.events.until', { date: format(event.endsOn) })}</span>
                  )}
                </div>
                <div>
                  <strong>{event.venue}</strong>
                  <span>{venueAddress(event)}</span>
                  {event.venuePublic && event.venueId && (
                    <Link className="events-link" to={'/s/' + event.venueId}>
                      {t('app.venues.profile')}
                    </Link>
                  )}
                  {(event.venuePublic !== false || event.venueId) && (
                    <VenueLinks place={event} description={location} />
                  )}
                </div>
              </div>
              {onChange && (
                <div className="events-actions events-manage">
                  <Button
                    variant={active.length ? 'outline' : undefined}
                    className={active.length ? secondary : primary}
                    onClick={onEdit}
                    disabled={busy}
                  >
                    <Pencil size={16} aria-hidden />
                    {t('app.events.edit')}
                  </Button>
                  {state !== 'ended' && (
                    <Button
                      variant="outline"
                      className={secondary}
                      disabled={busy}
                      onClick={() =>
                        void onChange({ ...event, status: paused ? 'active' : 'paused' })
                      }
                    >
                      {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
                      {t(paused ? 'app.events.resume' : 'app.events.pause')}
                    </Button>
                  )}
                  {event.status !== 'ended' && (
                    <Button
                      className="app-button app-button--danger"
                      variant="outline"
                      disabled={busy}
                      onClick={() => confirm('end')}
                    >
                      <Flag size={16} aria-hidden />
                      {t('app.events.end')}
                    </Button>
                  )}
                  {onDelete && event.status === 'ended' && (
                    <Button
                      className="app-button app-button--danger"
                      variant="outline"
                      disabled={busy}
                      onClick={() => confirm('delete')}
                    >
                      <Trash2 size={16} aria-hidden />
                      {t('app.events.remove')}
                    </Button>
                  )}
                </div>
              )}
            </section>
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
                        {cancelButton(date)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t('app.events.noDates')}</p>
                )}
                {dates.length > limit && (
                  <Button
                    className={secondary}
                    variant="outline"
                    onClick={() => setLimit((n) => n + 6)}
                  >
                    {t('app.events.more')}
                  </Button>
                )}
              </section>
            )}
          </>
        ) : (
          <EventResults event={event} view={view} managing={Boolean(onChange)} format={format} />
        )}
      </div>
      {confirmation && onChange && (
        <ConfirmModal
          title={t('app.events.' + confirmKey)}
          confirmLabel={t('app.events.' + confirmKey)}
          description={
            removing
              ? t('app.events.removeHelp', { name: event.name, count: event.tournaments.length })
              : end
                ? t('app.events.endHelp')
                : t('app.events.cancelHelp', { date: format(confirmation) })
          }
          destructive
          onClose={() => confirm(undefined)}
          onConfirm={() => {
            confirm(undefined);
            if (removing) void onDelete?.();
            else if (end) void onChange({ ...event, status: 'ended' });
            else void onChange(event, confirmation);
          }}
        />
      )}
    </>
  );
}
