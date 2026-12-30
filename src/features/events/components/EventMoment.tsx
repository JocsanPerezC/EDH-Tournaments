import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crown, Eye, MapPin, Play, QrCode, Swords, Trophy } from 'lucide-react';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { JoinCode, SeatsBar } from '@/components/tournament/JoinCode';
import { stepAction, stepDescription, stepTarget } from '@/components/tournament/nextStepCopy';
import { StepIcon } from '@/components/tournament/StepIcon';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { foreignCountry } from '@/domain/countries';
import type { eventStandings } from '@/domain/eventStandings';
import {
  daysUntil,
  eventStatus,
  eventTime,
  hasStarted,
  localDate,
  upcomingDates,
  type EventDetail,
} from '@/domain/events';
import { nextStep } from '@/domain/nextStep';
import type { Tournament } from '@/domain/types';
import { supabaseConfigured } from '@/lib/supabase/client';

const secondary = 'app-button app-button--secondary';

function OpenEdition({
  event,
  edition,
  managing,
  format,
  numbered,
}: {
  event: EventDetail;
  edition: Tournament;
  managing: boolean;
  format: (date: string) => string;
  /** Con varios torneos abiertos, dice de qué fecha es cada uno. */
  numbered: boolean;
}) {
  const { t } = useTranslation();
  const started = hasStarted(edition);
  const today = edition.eventDate === localDate(event.timeZone);
  const step = nextStep(edition);
  const joined = edition.players.filter((player) => player.active).length;
  const max = edition.maxPlayers ?? event.maxPlayers;
  const base = '/tournaments/' + edition.id + '/';
  return (
    <div className="event-moment__edition">
      <div className="event-moment__text">
        <h2>{t('app.events.' + (started ? 'playing' : today ? 'today' : 'current'))}</h2>
        {numbered && <EditionNumber number={edition.eventNumber} total={event.target} />}
        {started ? (
          <strong className="event-moment__big">
            {t('app.events.round', {
              round: Math.max(1, edition.rounds.length),
              total: edition.plannedRounds,
            })}
          </strong>
        ) : (
          <>
            <strong className="event-moment__big">{eventTime(event, edition.eventDate!)}</strong>
            {!today && <span>{format(edition.eventDate!)}</span>}
          </>
        )}
        {!started && !managing && <Place event={event} />}
        {started ? (
          <p>{managing ? stepDescription(step) : t('app.events.players', { count: joined })}</p>
        ) : (
          <SeatsBar joined={joined} max={max} />
        )}
        {managing && !started && <JoinCode tournamentId={edition.id} />}
      </div>
      <div className="events-actions">
        {managing ? (
          <>
            <Link className={primary} to={base + stepTarget(step)}>
              <StepIcon step={step} />
              {stepAction(step)}
            </Link>
            {!started && step.kind !== 'players' && (
              <Link className={secondary} to={base + 'players?invitar'}>
                <QrCode size={16} aria-hidden="true" />
                {t('app.organizerDashboard.invitations')}
              </Link>
            )}
            <Link className={secondary} to={'/tournaments/' + edition.id}>
              <Trophy size={16} aria-hidden="true" />
              {t('app.events.play')}
            </Link>
          </>
        ) : (
          supabaseConfigured && (
            <>
              {!started && (
                <Link className={primary} to="/unirse">
                  <Swords size={16} aria-hidden="true" />
                  {t('app.events.join')}
                </Link>
              )}
              {edition.isPublic && (
                <PublicTournamentLink
                  className={started ? primary : secondary}
                  to={'/t/' + edition.publicSlug}
                >
                  <Eye size={16} aria-hidden="true" />
                  {t('app.tournament.publicView')}
                </PublicTournamentLink>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}

function Place({ event }: { event: EventDetail }) {
  const { i18n } = useTranslation();
  return (
    <span className="event-moment__place">
      <MapPin size={16} aria-hidden="true" />
      {[event.venue, event.canton, foreignCountry(event, i18n.language)].filter(Boolean).join(', ')}
    </span>
  );
}

/**
 * Lo que importa ahora del evento: la jornada abierta, la próxima fecha, la pausa o quién ganó.
 * `onResume` solo llega a quien organiza, que ya tiene «Ver clasificación» en su resumen.
 */
export function EventMoment({
  event,
  results,
  managing,
  busy,
  format,
  onResume,
  onStandings,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  managing: boolean;
  busy: boolean;
  format: (date: string) => string;
  onResume?: () => void;
  onStandings?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const state = eventStatus(event);
  const open = event.tournaments.filter((edition) => edition.status === 'activo');
  if (open.length)
    return (
      <section className="event-moment is-open">
        {open.map((edition) => (
          <OpenEdition
            key={edition.id}
            {...{ event, edition, managing, format }}
            numbered={open.length > 1}
          />
        ))}
      </section>
    );

  if (state === 'ended') {
    const champions = results.rows.filter((row) => row.rank === 1);
    return (
      <section className={'event-moment' + (champions.length ? ' is-champion' : '')}>
        <h2>{t('app.events.' + (champions.length ? 'champion' : 'over'))}</h2>
        {champions.length > 0 ? (
          <>
            <div className="event-moment__champion">
              <Avatar
                name={champions[0].player.name}
                src={champions[0].player.avatarUrl}
                className="event-face is-large"
              />
              <div>
                <strong className="event-moment__big">
                  {names.format(champions.map((row) => row.player.name))}
                </strong>
                <p>{t('app.events.championPoints', { count: champions[0].points })}</p>
              </div>
            </div>
            {onStandings && (
              <Button variant="outline" className={secondary} onClick={onStandings}>
                <Trophy size={16} aria-hidden="true" />
                {t('app.events.seeStandings')}
              </Button>
            )}
          </>
        ) : (
          <p>{t('app.events.overHelp')}</p>
        )}
      </section>
    );
  }

  if (state === 'paused')
    return (
      <section className="event-moment">
        <h2>{t('app.events.paused')}</h2>
        <p>{t('app.events.' + (managing ? 'pausedManage' : 'pausedHelp'))}</p>
        {onResume && (
          <Button className={primary} disabled={busy} onClick={onResume}>
            <Play size={16} aria-hidden="true" />
            {t('app.events.resume')}
          </Button>
        )}
      </section>
    );

  const next = upcomingDates(event, 1)[0];
  const last = results.played.at(-1);
  const winners = last && results.winners.get(last.id);
  return (
    <section className="event-moment">
      <h2>{t('app.events.' + (next ? 'next' : 'noDates'))}</h2>
      {next && (
        <>
          <strong className="event-moment__big is-relative">
            {new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' }).format(
              daysUntil(event, next),
              'day',
            )}
          </strong>
          <span className="event-moment__date">
            {format(next)} · {eventTime(event, next)}
          </span>
        </>
      )}
      {next && !managing && <Place event={event} />}
      {next && <p>{t(managing ? 'app.events.opensThatDayManage' : 'app.events.opensThatDay')}</p>}
      {winners?.length ? (
        <span className="event-moment__last">
          <Avatar name={winners[0].name} src={winners[0].avatarUrl} className="event-face" />
          <span>
            <Crown size={14} aria-hidden="true" />{' '}
            {t('app.events.lastWinner', { name: names.format(winners.map((p) => p.name)) })}
          </span>
        </span>
      ) : null}
    </section>
  );
}
