import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crown, MapPin, QrCode, Repeat, Trophy } from 'lucide-react';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { JoinCode, SeatsBar } from '@/components/tournament/JoinCode';
import { stepAction, stepDescription, stepTarget } from '@/components/tournament/nextStepCopy';
import { StepIcon } from '@/components/tournament/StepIcon';
import { Avatar } from '@/components/ui/Avatar';
import { primary } from '@/components/ui/classes';
import {
  daysUntil,
  eventAgenda,
  eventTime,
  hasStarted,
  localDate,
  type EventSeries,
} from '@/domain/events';
import { playingTables } from '@/domain/freeTables';
import { nextStep } from '@/domain/nextStep';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';

export const secondary = 'app-button app-button--secondary';

export type AgendaItem = ReturnType<typeof eventAgenda>[number];

function Place({ children }: { children: string }) {
  return (
    <span className="event-moment__place">
      <MapPin size={16} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Un torneo activo: qué está pasando y el siguiente paso. El primero va en grande y con cartel. */
export function LiveCard({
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
            {tournament.freeTables
              ? t('app.freeTables.playing', { count: playingTables(tournament).length })
              : t('app.events.round', {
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
export function NextCard({ item }: { item: AgendaItem }) {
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

export function LastResult({ tournament }: { tournament: Tournament }) {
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
export function FirstSteps() {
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
