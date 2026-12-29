import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crown, Trophy } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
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

const secondary = 'app-button app-button--secondary';
const PAGE = 6;

/** Todas las fechas del evento: las que vienen, para cancelarlas, y las que ya pasaron. */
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
  onCancel: (date: string) => Promise<void>;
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
  const name = (stop: SeasonDate) =>
    stop.number ? t('app.events.edition', { number: stop.number }) : format(stop.date);

  const upcoming = (stop: SeasonDate) => {
    const { date, state, tournament } = stop;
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
        {tournament && (
          <Link className={secondary} to={'/tournaments/' + tournament.id}>
            {t('app.events.open')}
          </Link>
        )}
        {/* Una jornada de hoy sin empezar todavía se puede cancelar. */}
        {!dropped && (!tournament || !hasStarted(tournament)) && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            className={secondary}
            aria-label={t('app.events.cancelDate') + ' · ' + format(date)}
            onClick={() => setCancelling(date)}
          >
            <span className="event-date__long">{t('app.events.cancelDate')}</span>
            <span className="event-date__short">{t('app.common.cancel')}</span>
          </Button>
        )}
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
        <Link
          className={secondary}
          to={'/tournaments/' + tournament.id + '/standings'}
          aria-label={t('app.events.seeTournament') + ' · ' + format(date)}
        >
          <Trophy size={16} aria-hidden="true" />
          <span className="event-date__long">{t('app.events.seeTournament')}</span>
          <span className="event-date__short">{t('app.events.see')}</span>
        </Link>
      </DateRow>
    );
  };

  return (
    <div className="event-columns">
      <section className="app-panel event-dates">
        <h2>{t('app.events.upcoming')}</h2>
        {coming.length > 0 ? (
          <ul>{coming.map(upcoming)}</ul>
        ) : (
          <p>
            {t(eventStatus(event) === 'paused' ? 'app.events.pausedManage' : 'app.events.noDates')}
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
      <section className="app-panel event-dates">
        <h2>{t('app.events.previous')}</h2>
        {previous.length > 0 ? <ul>{previous.map(past)}</ul> : <p>{t('app.events.noPrevious')}</p>}
      </section>
      {cancelling && (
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
