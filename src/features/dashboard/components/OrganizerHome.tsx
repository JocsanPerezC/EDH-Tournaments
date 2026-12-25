import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Crown,
  LayoutDashboard,
  MapPin,
  Plus,
  QrCode,
  Repeat,
  Trophy,
} from 'lucide-react';
import { Notice } from '@/components/feedback/Notice';
import { FocusCardSkeleton, ListSkeleton } from '@/components/feedback/Skeleton';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { JoinCode, SeatsBar } from '@/components/tournament/JoinCode';
import { stepAction, stepDescription, stepTarget } from '@/components/tournament/nextStepCopy';
import { StepIcon } from '@/components/tournament/StepIcon';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Avatar } from '@/components/ui/Avatar';
import { primary } from '@/components/ui/classes';
import { listEvents } from '@/data/eventRepository';
import {
  daysUntil,
  eventAgenda,
  eventTime,
  hasStarted,
  localDate,
  type EventSeries,
} from '@/domain/events';
import { nextStep } from '@/domain/nextStep';
import { standings } from '@/domain/scoring';
import { finishedAt } from '@/domain/tournamentDates';
import type { Tournament } from '@/domain/types';

const secondary = 'app-button app-button--secondary';
const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
type AgendaItem = ReturnType<typeof eventAgenda>[number];

function Place({ children }: { children: string }) {
  return (
    <span className="event-moment__place">
      <MapPin size={16} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Un torneo activo: qué está pasando y el siguiente paso. El primero va en grande y con cartel. */
function LiveCard({
  tournament,
  event,
  main,
}: {
  tournament: Tournament;
  event?: EventSeries;
  main: boolean;
}) {
  const { t } = useTranslation();
  const step = nextStep(tournament);
  const started = hasStarted(tournament);
  const today = event && tournament.eventDate === localDate(event.timeZone);
  const base = '/tournaments/' + tournament.id;
  const joined = tournament.players.filter((player) => player.active).length;
  return (
    <article className={'home-card is-live' + (main ? ' is-main' : '')}>
      {main && event?.imageUrl && <img className="home-card__art" src={event.imageUrl} alt="" />}
      <div className="home-card__body">
        <div className="events-actions">
          <strong className="home-card__label">
            {t('app.events.' + (started ? 'playing' : today ? 'today' : 'current'))}
          </strong>
          <EditionNumber number={tournament.eventNumber} total={event?.target} />
        </div>
        <h2>
          <Link to={base}>{tournament.name}</Link>
        </h2>
        {started ? (
          <p className="home-card__fact">
            {t('app.events.round', {
              round: Math.max(1, tournament.rounds.length),
              total: tournament.plannedRounds,
            })}
          </p>
        ) : (
          event &&
          tournament.eventDate && (
            <p className="home-card__fact">{eventTime(event, tournament.eventDate)}</p>
          )
        )}
        {event && <Place>{[event.venue, event.canton].filter(Boolean).join(', ')}</Place>}
        {started || !tournament.maxPlayers ? (
          <p className="home-card__note">{stepDescription(step)}</p>
        ) : (
          <SeatsBar joined={joined} max={tournament.maxPlayers} />
        )}
        {main && !started && <JoinCode tournamentId={tournament.id} />}
        <div className="home-card__actions">
          <Link className={main ? primary : secondary} to={base + '/' + stepTarget(step)}>
            <StepIcon step={step} />
            {stepAction(step)}
          </Link>
          {main && !started && step.kind !== 'players' && (
            <Link className={secondary} to={base + '/players?invitar'}>
              <QrCode size={16} aria-hidden="true" />
              {t('app.organizerDashboard.invitations')}
            </Link>
          )}
          {main && (
            <Link className={secondary} to={base}>
              <Trophy size={16} aria-hidden="true" />
              {t('app.events.play')}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/** Sin torneos activos, lo más importante es cuándo se vuelve a jugar. */
function NextCard({ item }: { item: AgendaItem }) {
  const { t, i18n } = useTranslation();
  const { event, date, time } = item;
  return (
    <article className="home-card is-main">
      {event.imageUrl && <img className="home-card__art" src={event.imageUrl} alt="" />}
      <div className="home-card__body">
        <strong className="home-card__label">{t('app.events.next')}</strong>
        <h2>
          <Link to={'/eventos/' + event.id}>{event.name}</Link>
        </h2>
        <p className="home-card__fact">
          {new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' }).format(
            daysUntil(event, date),
            'day',
          )}
          {' · ' + time}
        </p>
        <Place>{[event.venue, event.canton].filter(Boolean).join(', ')}</Place>
        <p className="home-card__note">{t('app.events.opensThatDay')}</p>
        <div className="home-card__actions">
          <Link className={secondary} to={'/eventos/' + event.id}>
            {t('app.events.backToEvent')}
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Siete días para ver de un vistazo cuándo hay juego, y debajo las fechas. */
function Week({ agenda, shown }: { agenda: AgendaItem[]; shown: AgendaItem[] }) {
  const { t, i18n } = useTranslation();
  const [day, setDay] = useState<string>();
  const start = Date.parse(localDate(deviceZone));
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(start + index * 86400000).toISOString().slice(0, 10),
  );
  const label = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', ...options }).format(new Date(date));
  const selected = day && agenda.some((item) => item.date === day) ? day : undefined;
  const items = selected ? agenda.filter((item) => item.date === selected) : shown.slice(0, 5);
  return (
    <section className="app-panel home-week">
      <div className="events-heading">
        <h2>{t('app.organizerDashboard.week')}</h2>
        <Link className="events-link" to="/eventos">
          {t('app.events.mine')}
        </Link>
      </div>
      <div className="home-week__days" role="group" aria-label={t('app.organizerDashboard.week')}>
        {days.map((date, index) => {
          const count = agenda.filter((item) => item.date === date).length;
          return (
            <button
              key={date}
              type="button"
              disabled={!count}
              className={'home-week__day' + (index === 0 ? ' is-today' : '')}
              aria-pressed={selected === date}
              aria-label={
                label(date, { weekday: 'long', day: 'numeric', month: 'long' }) +
                '. ' +
                t('app.organizerDashboard.dayDates', { count })
              }
              onClick={() => setDay(selected === date ? undefined : date)}
            >
              <span>{label(date, { weekday: 'short' })}</span>
              <strong>{Number(date.slice(8))}</strong>
              <i className={count ? 'has-dates' : undefined} />
            </button>
          );
        })}
      </div>
      {items.length ? (
        <ul className="home-week__list">
          {items.map(({ event, date, time }) => (
            <li key={event.id + date}>
              <Link to={'/eventos/' + event.id}>
                <time dateTime={date}>
                  <span>{label(date, { month: 'short' })}</span>
                  <strong>{Number(date.slice(8))}</strong>
                </time>
                <span className="home-week__event">
                  <strong>{event.name}</strong>
                  <span>
                    {label(date, { weekday: 'long' })} · {time} · {event.venue}
                  </span>
                </span>
                {event.imageUrl && <img src={event.imageUrl} alt="" loading="lazy" />}
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('app.organizerDashboard.noMoreDates')}</p>
      )}
    </section>
  );
}

function LastResult({ tournament }: { tournament: Tournament }) {
  const { t, i18n } = useTranslation();
  const champions = standings(tournament).filter((row) => row.rank === 1 && row.roundsPlayed > 0);
  return (
    <section className="home-card home-last">
      <div className="home-card__body">
        <h2 className="home-card__label">{t('app.organizerDashboard.lastResult')}</h2>
        {champions.length > 0 && (
          <div className="event-moment__champion">
            <Avatar
              name={champions[0].player.name}
              src={champions[0].player.avatarUrl}
              className="event-face is-large"
            />
            <strong className="home-last__name">
              <Crown size={18} aria-hidden="true" />{' '}
              {new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
                champions.map((row) => row.player.name),
              )}
            </strong>
          </div>
        )}
        <Link className="events-link" to={`/tournaments/${tournament.id}/standings`}>
          {tournament.name}
        </Link>
        <div className="home-card__actions">
          <Link className={secondary} to={`/tournaments/new?repetir=${tournament.id}`}>
            <Repeat size={16} aria-hidden="true" />
            {t('app.organizerDashboard.repeat')}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Cuenta nueva: los tres pasos para tener el primer torneo andando. */
function FirstSteps() {
  const { t } = useTranslation();
  return (
    <section className="home-card is-main">
      <div className="home-card__body">
        <h2>{t('app.organizerDashboard.welcome')}</h2>
        <ol className="home-steps">
          {(['venue', 'event', 'invite'] as const).map((step) => (
            <li key={step}>
              <strong>{t(`app.organizerDashboard.first.${step}`)}</strong>
              <span>{t(`app.organizerDashboard.first.${step}Help`)}</span>
            </li>
          ))}
        </ol>
        <div className="home-card__actions">
          <Link className={secondary} to="/sedes">
            {t('app.venues.title')}
          </Link>
          <Link className={secondary} to="/eventos/nuevo">
            {t('app.eventFields.create')}
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Inicio del organizador: arriba lo que toca ahora (torneos activos o la próxima fecha) y debajo
 * la semana de sus eventos y el último resultado. `events` fijo solo se usa en el muestrario.
 */
export function OrganizerHome({
  tournaments,
  ready,
  remoteError,
  events: preset,
}: {
  tournaments: Tournament[];
  ready: boolean;
  remoteError?: string;
  events?: EventSeries[];
}) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<EventSeries[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (preset || !ready) return;
    let live = true;
    void listEvents(tournaments)
      .then((items) => {
        if (!live) return;
        setLoaded(items);
        setFailed(false);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [preset, ready, tournaments]);
  const events = preset ?? loaded;

  // Primero los que ya se están jugando; después, los más recientes.
  const active = tournaments
    .filter((tournament) => tournament.status === 'activo')
    .sort(
      (a, b) =>
        Number(hasStarted(b)) - Number(hasStarted(a)) || b.createdAt.localeCompare(a.createdAt),
    );
  const last = tournaments
    .filter((tournament) => tournament.status === 'finalizado')
    .sort((a, b) => finishedAt(b).localeCompare(finishedAt(a)))[0];
  const agenda = events ? eventAgenda(events) : [];
  // Lo que ya está en la tarjeta de arriba no se repite en la lista.
  const next = active.length ? undefined : agenda[0];
  const shown = agenda.filter(
    (item) => item !== next && !item.event.activeDates.includes(item.date),
  );
  const loading = !ready || (!events && !failed);
  const isNew = !loading && !failed && !tournaments.length && !events?.length;

  return (
    <div className="dashboard-board home">
      <header className="dashboard-board__header home__header">
        <h1 className="flex items-center gap-3">
          <LayoutDashboard className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {t('app.shell.home')}
        </h1>
        <ActionMenu
          label={t('app.organizerDashboard.create')}
          className={active.length ? secondary : primary}
          trigger={
            <>
              <Plus size={18} aria-hidden="true" />
              {t('app.organizerDashboard.create')}
              <ChevronDown size={16} aria-hidden="true" />
            </>
          }
          actions={[
            {
              label: t('app.organizerDashboard.createTournament'),
              icon: Trophy,
              to: '/tournaments/new',
            },
            { label: t('app.eventFields.create'), icon: CalendarPlus, to: '/eventos/nuevo' },
          ]}
        />
      </header>
      {remoteError && <Notice error>{remoteError}</Notice>}
      {!ready || (!active.length && loading) ? (
        <FocusCardSkeleton label={t('app.dashboard.loading')} />
      ) : active.length ? (
        <div className="home__live">
          {active.map((tournament, index) => (
            <LiveCard
              key={tournament.id}
              tournament={tournament}
              event={events?.find((event) => event.id === tournament.eventId)}
              main={index === 0}
            />
          ))}
        </div>
      ) : next ? (
        <NextCard item={next} />
      ) : isNew ? (
        <FirstSteps />
      ) : (
        <section className="home-card is-main">
          <div className="home-card__body">
            <h2>{t('app.organizerDashboard.noActiveTitle')}</h2>
            <p className="home-card__note">{t('app.organizerDashboard.noActiveDescription')}</p>
          </div>
        </section>
      )}
      {ready && !isNew && (
        <div className={'home__more' + (last ? '' : ' is-single')}>
          {failed ? (
            <Notice error>{t('app.events.failed')}</Notice>
          ) : !events ? (
            <ListSkeleton />
          ) : events.length ? (
            <Week agenda={agenda} shown={shown} />
          ) : (
            <section className="app-panel home-week">
              <h2>{t('app.organizerDashboard.week')}</h2>
              <p>{t('app.events.intro')}</p>
              <div>
                <Link className={secondary} to="/eventos/nuevo">
                  <CalendarDays size={16} aria-hidden="true" />
                  {t('app.eventFields.create')}
                </Link>
              </div>
            </section>
          )}
          {last && <LastResult tournament={last} />}
        </div>
      )}
    </div>
  );
}
