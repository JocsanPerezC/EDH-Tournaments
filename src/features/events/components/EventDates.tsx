import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarX, ChevronRight, Crown } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { attendance } from '@/domain/attendance';
import type { eventStandings } from '@/domain/eventStandings';
import {
  eventStatus,
  eventTime,
  hasStarted,
  localDate,
  seasonPath,
  type EventDetail,
  type SeasonDate,
} from '@/domain/events';
import type { Tournament } from '@/domain/types';
import { supabaseConfigured } from '@/lib/supabase/client';

const secondary = 'app-button app-button--secondary';
const PAGE = 6;

/**
 * Todas las fechas del evento: las que vienen y las que ya pasaron. `onCancel` solo llega a quien
 * organiza; los demás van a la vista pública de cada torneo.
 */
export function EventDates({
  event,
  results,
  busy,
  format,
  onCancel,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  busy: boolean;
  format: (date: string) => string;
  onCancel?: (date: string) => Promise<unknown>;
}) {
  const { t, i18n } = useTranslation();
  const [limit, setLimit] = useState(PAGE);
  const [cancelling, setCancelling] = useState<string>();
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const weekday = new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', weekday: 'long' });
  const present = useMemo(
    () =>
      new Map(
        attendance(event.tournaments).dates.map(({ tournament, players }) => [
          tournament.id,
          players,
        ]),
      ),
    [event.tournaments],
  );
  // Una más de las que se muestran, para saber si quedan otras.
  const path = seasonPath(event, undefined, limit + 1);
  const ahead = path.filter((stop) => stop.state === 'next' || stop.state === 'upcoming');
  const hidden = new Set(ahead.slice(limit));
  // Una fecha cancelada que aún no llega sigue entre las próximas.
  const today = localDate(event.timeZone);
  const isPast = ({ state, date }: SeasonDate) =>
    state === 'played' || ((state === 'cancelled' || state === 'missed') && date < today);
  const coming = path.filter((stop) => !isPast(stop) && !hidden.has(stop));
  const previous = path.filter(isPast).reverse();
  const state = eventStatus(event);
  const managing = Boolean(onCancel);
  const link = (tournament: Tournament, page = '') => {
    if (managing) return '/tournaments/' + tournament.id + page;
    return supabaseConfigured && tournament.isPublic ? '/t/' + tournament.publicSlug : undefined;
  };
  const name = ({ number, date, tournament }: SeasonDate) => {
    const short = number ? t('app.events.edition', { number }) : format(date);
    // Un torneo al que le cambiaron el nombre lo muestra; los demás repetirían el del evento.
    return tournament && !tournament.name.startsWith(event.name)
      ? short + ' · ' + tournament.name
      : short;
  };

  const upcoming = (stop: SeasonDate) => {
    const { date, state, tournament } = stop;
    const to = tournament && link(tournament);
    const dropped = state === 'cancelled' || state === 'missed';
    return (
      <DateRow
        key={date}
        stop={stop}
        title={dropped ? t('app.events.' + state) : name(stop)}
        tag={
          state === 'active' || state === 'next' ? (
            <span className={'events-state' + (state === 'active' ? ' is-active' : '')}>
              {t(state === 'active' ? 'app.events.now' : 'app.events.nextShort')}
            </span>
          ) : undefined
        }
        detail={
          <span className="event-date__when">
            {weekday.format(new Date(date))} · {eventTime(event, date)}
          </span>
        }
      >
        {/* Una jornada de hoy sin empezar todavía se puede cancelar. */}
        {managing && !dropped && (!tournament || !hasStarted(tournament)) && (
          <ActionMenu
            label={t('app.common.optionsFor', { name: format(date) })}
            className="app-button app-button--quiet app-button--icon"
            actions={[
              {
                label: t('app.events.cancelDate'),
                icon: CalendarX,
                danger: true,
                disabled: busy,
                onSelect: () => setCancelling(date),
              },
            ]}
          />
        )}
        {to && <OpenDate to={to} label={t('app.events.play') + ' · ' + format(date)} />}
      </DateRow>
    );
  };

  const past = (stop: SeasonDate) => {
    const { date, state, tournament } = stop;
    if (!tournament) {
      const players = event.exceptions.find((entry) => entry.date === date)?.players ?? 0;
      return (
        <DateRow
          key={date}
          stop={stop}
          title={t('app.events.' + state)}
          detail={t('app.events.' + state + 'Detail', { count: players })}
        />
      );
    }
    const to = link(tournament, '/standings');
    const champions = results.winners.get(tournament.id);
    return (
      <DateRow
        key={date}
        stop={stop}
        title={name(stop)}
        detail={
          <>
            {champions?.length ? (
              <>
                <Crown size={15} aria-hidden="true" />{' '}
                <span className="sr-only">{t('app.events.wonDate')}: </span>
                <b>{names.format(champions.map((player) => player.name))}</b> ·{' '}
              </>
            ) : null}
            {t('app.events.attendance', { count: present.get(tournament.id) ?? 0 })}
          </>
        }
      >
        {to && <OpenDate to={to} label={t('app.events.seeTournament') + ' · ' + format(date)} />}
      </DateRow>
    );
  };

  return (
    <div className="event-columns">
      {(managing || state !== 'ended' || coming.length > 0) && (
        <section className="app-panel event-dates">
          <h2>{t('app.events.upcoming')}</h2>
          {coming.length > 0 ? (
            <ul>{coming.map(upcoming)}</ul>
          ) : (
            <p>
              {t(
                state !== 'paused'
                  ? 'app.events.noDates'
                  : managing
                    ? 'app.events.pausedManage'
                    : 'app.events.pausedHelp',
              )}
            </p>
          )}
          {hidden.size > 0 && (
            <Button
              type="button"
              variant="outline"
              className={secondary}
              onClick={() => setLimit((current) => current + PAGE)}
            >
              {t('app.events.more')}
            </Button>
          )}
        </section>
      )}
      <section className="app-panel event-dates">
        <h2>{t('app.events.previous')}</h2>
        {previous.length > 0 ? <ul>{previous.map(past)}</ul> : <p>{t('app.events.noPrevious')}</p>}
      </section>
      {cancelling && onCancel && (
        <ConfirmModal
          title={t('app.events.cancelDate')}
          confirmLabel={t('app.events.cancelDate')}
          description={t('app.events.cancelHelp', { date: format(cancelling) })}
          destructive
          onClose={() => setCancelling(undefined)}
          onConfirm={() => {
            setCancelling(undefined);
            void onCancel(cancelling);
          }}
        />
      )}
    </div>
  );
}

/** La flecha de una fila: se abre tocando cualquier parte de ella. */
function OpenDate({ to, label }: { to: string; label: string }) {
  return (
    <PublicTournamentLink className="event-date__go" to={to} aria-label={label}>
      <ChevronRight size={18} aria-hidden="true" />
    </PublicTournamentLink>
  );
}

function DateRow({
  stop: { date, state },
  title,
  tag,
  detail,
  children,
}: {
  stop: SeasonDate;
  title: string;
  tag?: ReactNode;
  detail: ReactNode;
  children?: ReactNode;
}) {
  const { i18n } = useTranslation();
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', ...options }).format(new Date(date));
  return (
    <li className={'event-date is-' + state}>
      <time className="event-date__tile" dateTime={date}>
        <b>{part({ day: 'numeric' })}</b>
        <span>{part({ month: 'short' })}</span>
      </time>
      <div className="event-date__body">
        <h3>
          {title} {tag}
        </h3>
        <p>{detail}</p>
      </div>
      {children && <div className="event-date__actions">{children}</div>}
    </li>
  );
}
