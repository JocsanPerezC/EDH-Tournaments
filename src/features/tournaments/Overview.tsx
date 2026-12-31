import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { Trophy } from 'lucide-react';
import { useTournaments } from '@/state/TournamentContext';
import { supabaseConfigured } from '@/lib/supabase/client';
import { PageCoverImage } from '@/components/layout/PageCover';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { SeatsBar } from '@/components/tournament/JoinCode';
import { Leaders } from '@/components/tournament/Leaders';
import { RoundPath } from '@/components/tournament/RoundPath';
import { stepAction, stepDescription, stepTarget } from '@/components/tournament/nextStepCopy';
import { StepIcon } from '@/components/tournament/StepIcon';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { nextStep } from '@/domain/nextStep';
import { standings } from '@/domain/scoring';
import { finishedAt } from '@/domain/tournamentDates';
import { tournamentImage, type Standing, type Tournament } from '@/domain/types';
import i18n from '@/i18n';

import { useEventState } from '@/features/tournaments/useEventState';
import { Current } from '@/features/tournaments/currentTournament';
import { PublicLinkPanel } from '@/features/tournaments/components/PublicLinkPanel';
import { field, primary } from '@/components/ui/classes';

export function Overview() {
  const tournament = Current();
  const event = useEventState(tournament.eventId);
  return <OverviewBoard tournament={tournament} eventTarget={event?.target} />;
}

/**
 * Resumen del torneo, con la estructura del de un evento: qué toca hacer (o quién ganó), el camino
 * de rondas, los datos del torneo y quién va ganando. Exportado para el muestrario.
 */
export function OverviewBoard({
  tournament,
  eventTarget,
}: {
  tournament: Tournament;
  /** Torneos que tendrá el evento al que pertenece, si tiene un total. */
  eventTarget?: number | null;
}) {
  const base = '/tournaments/' + tournament.id;
  const finished = tournament.status === 'finalizado';
  const hasResults = tournament.rounds.some((round) =>
    round.pods.some((pod) => (pod.results?.length ?? 0) > 0),
  );
  const rows = hasResults ? standings(tournament) : [];
  const shareable = !tournament.eventId || (tournament.isPublic && supabaseConfigured);
  return (
    <div className="events-page overview">
      {finished ? (
        <Finished tournament={tournament} champions={rows.filter((row) => row.rank === 1)} />
      ) : (
        <Now tournament={tournament} />
      )}
      {!tournament.freeTables && (
        <div className="app-panel">
          <RoundPath
            rounds={tournament.rounds}
            planned={tournament.plannedRounds}
            linkTo={(roundId) => ({ to: base + '/rounds', state: { roundId } })}
          />
        </div>
      )}
      <div className={rows.length || shareable ? 'event-top' : 'events-section'}>
        <About tournament={tournament} eventTarget={eventTarget} />
        {(rows.length > 0 || shareable) && (
          <div className="overview__side">
            {rows.length > 0 && (
              <Leaders rows={rows} finished={finished} to={base + '/standings'} />
            )}
            {shareable && (
              <PublicLinkPanel name={tournament.name} publicSlug={tournament.publicSlug} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Lo que toca hacer ahora, con su botón. */
function Now({ tournament }: { tournament: Tournament }) {
  const step = nextStep(tournament);
  const playing = step.kind === 'results' || (step.kind === 'tables' && step.playing > 0);
  return (
    <section className="event-moment is-open">
      <div className="event-moment__edition">
        <div className="event-moment__text">
          <h2>{i18n.t(playing ? 'app.events.playing' : 'app.organizerDashboard.nextStep')}</h2>
          <strong className="event-moment__big">
            {step.kind === 'tables'
              ? i18n.t(playing ? 'app.freeTables.played' : 'app.freeTables.playing', {
                  count: step.playing,
                })
              : tournament.freeTables
                ? i18n.t('app.freeTables.name')
                : i18n.t('app.events.round', {
                    round: 'round' in step ? step.round : Math.max(1, tournament.rounds.length),
                    total: tournament.plannedRounds,
                  })}
          </strong>
          <p>{stepDescription(step)}</p>
          {tournament.rounds.length === 0 && (
            <SeatsBar joined={activePlayers(tournament)} max={tournament.maxPlayers} />
          )}
        </div>
        <div className="events-actions">
          <Link className={primary} to={`/tournaments/${tournament.id}/${stepTarget(step)}`}>
            <StepIcon step={step} />
            {stepAction(step)}
          </Link>
        </div>
      </div>
    </section>
  );
}

const activePlayers = (tournament: Tournament) =>
  tournament.players.filter((player) => player.active).length;

/** Torneo terminado: quién ganó (o quienes empataron), cuándo y la clasificación. */
function Finished({ tournament, champions }: { tournament: Tournament; champions: Standing[] }) {
  const date = new Intl.DateTimeFormat(i18n.language.startsWith('en') ? 'en-US' : 'es-CR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(finishedAt(tournament)));
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  return (
    <section className={'event-moment' + (champions.length ? ' is-champion' : '')}>
      <h2>
        {i18n.t(champions.length ? 'app.tournament.firstPlace' : 'app.tournament.finishedTitle')}
      </h2>
      <div className="event-moment__champion">
        {champions.length > 0 && (
          <Avatar
            name={champions[0].player.name}
            src={champions[0].player.avatarUrl}
            className="event-face is-large"
          />
        )}
        <div>
          {champions.length > 0 && (
            <strong className="event-moment__big">
              {names.format(champions.map((row) => row.player.name))}
            </strong>
          )}
          <p>{i18n.t('app.tournament.finishedOn', { date })}</p>
        </div>
      </div>
      <Link className={primary} to={`/tournaments/${tournament.id}/standings`}>
        <Trophy size={16} aria-hidden="true" />
        {i18n.t('app.tournament.viewStandings')}
      </Link>
    </section>
  );
}

/** Los datos del torneo, dichos una sola vez, y la información que escribe quien organiza. */
function About({
  tournament,
  eventTarget,
}: {
  tournament: Tournament;
  eventTarget?: number | null;
}) {
  const image = tournamentImage(tournament);
  return (
    <section className="app-panel events-section">
      <h2>{i18n.t('app.tournament.about')}</h2>
      <div className="event-intro">
        {image && (
          <PageCoverImage
            src={image}
            alt={i18n.t('app.tournament.imageAlt', { name: tournament.name })}
          />
        )}
        <div className="event-facts-line">
          <div className="event-facts-line__tags">
            <EditionNumber number={tournament.eventNumber} total={eventTarget} />
          </div>
          <strong>{tournament.format}</strong>
          <span>
            {i18n.t(tournament.freeTables ? 'app.freeTables.summary' : 'app.tournament.size', {
              count: tournament.plannedRounds,
              players: activePlayers(tournament),
              max: tournament.maxPlayers,
            })}
          </span>
        </div>
      </div>
      <TournamentRuleTags tournament={tournament} />
      <Information tournament={tournament} />
    </section>
  );
}

/** Se escribe aquí mismo; guardar aparece al cambiar algo. Terminado el torneo, solo se lee. */
function Information({ tournament }: { tournament: Tournament }) {
  const { updateTournament } = useTournaments();
  const [information, setInformation] = useState(tournament.information);
  const changed = information.trim() !== tournament.information.trim();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateTournament(tournament.id, { information: information.trim() });
    showToast(i18n.t('app.tournament.informationSaved'));
  }
  if (tournament.status === 'finalizado')
    return tournament.information ? (
      <p className="whitespace-pre-wrap">{tournament.information}</p>
    ) : null;
  return (
    <form className="overview__information" onSubmit={save}>
      <label htmlFor="tournament-information">{i18n.t('app.tournament.information')}</label>
      <textarea
        id="tournament-information"
        aria-describedby="tournament-information-help"
        value={information}
        onChange={(event) => setInformation(event.target.value)}
        maxLength={2000}
        rows={4}
        className={`${field} resize-y`}
        placeholder={i18n.t('app.tournament.informationPlaceholder')}
      />
      <div>
        <small id="tournament-information-help">
          {changed ? `${information.length}/2000` : i18n.t('app.tournament.informationHelp')}
        </small>
        {changed && (
          <Button variant="outline" className="app-button app-button--secondary">
            {i18n.t('app.tournament.saveInformation')}
          </Button>
        )}
      </div>
    </form>
  );
}
