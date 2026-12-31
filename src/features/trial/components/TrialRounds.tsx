import { Check, Crown, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PodCard } from '@/components/tournament/PodCard';
import { RestingPair } from '@/components/tournament/RestingPair';
import { RoundAction } from '@/components/tournament/RoundAction';
import { RoundPath } from '@/components/tournament/RoundPath';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { lastOutcomePoints } from '@/domain/podEntry';
import { playedPods, restingPlayers } from '@/domain/pairs';
import { pendingPods } from '@/domain/podSave';
import type { Pod, Tournament } from '@/domain/types';
import { enabledWinMethods } from '@/domain/winMethods';

/** Sección Rondas: la ronda actual con las mismas mesas y el mismo botón de un torneo real. */
export function TrialRounds({
  tournament,
  onGenerate,
  onStart,
  onComplete,
  onSavePod,
  onStandings,
  onFinish,
}: {
  tournament: Tournament;
  onGenerate: () => void;
  onStart: (roundId: string) => void;
  onComplete: (roundId: string) => void;
  /** Devuelve el aviso para la mesa: el error o la confirmación. */
  onSavePod: (roundId: string, pod: Pod) => string | undefined;
  onStandings: () => void;
  /** Ver quién ganó, con la última ronda terminada. */
  onFinish: () => void;
}) {
  const { t } = useTranslation();
  const round = tournament.rounds.at(-1);
  if (!round) return null;
  const finished = tournament.status === 'finalizado';
  const completed = round.status === 'completada';
  const pending = pendingPods(tournament, round.pods).length;
  const suggestedPoints = lastOutcomePoints(
    tournament.rounds.flatMap((item) => playedPods(item.pods)),
  );
  const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
  const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const tables = playedPods(round.pods);
  return (
    <section className="rounds-deck">
      <div className="app-panel round-top">
        <h2 className="sr-only">
          {t('landing.trial.roundOf', { number: round.number, total: tournament.plannedRounds })}
        </h2>
        <RoundPath
          rounds={tournament.rounds}
          planned={tournament.plannedRounds}
          selectedId={round.id}
        />
        <div className="round-top__side">
          <div className="round-status">
            <p role="status">
              {round.status === 'activa' && !pending && <Check size={18} aria-hidden />}
              <span>
                {round.status === 'activa' && pending < tables.length
                  ? pending
                    ? t('app.tournament.roundPath.missing', { count: pending })
                    : t('app.tournament.roundPath.saved')
                  : t(`landing.trial.roundStatus.${finished ? 'finalizada' : round.status}`)}
              </span>
            </p>
          </div>
          <div className="round-top__actions">
            {completed && (
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary rounds-deck__action"
                onClick={onStandings}
              >
                <Trophy size={16} aria-hidden />
                {t('landing.trial.seeStandings')}
              </Button>
            )}
            {finished ? (
              <Button className={`${primary} rounds-deck__action`} onClick={onFinish}>
                <Crown size={16} aria-hidden />
                {t('landing.trial.seeWinner')}
              </Button>
            ) : (
              <RoundAction
                openRound={completed ? undefined : round}
                viewingOther={false}
                generating={false}
                busy={false}
                onGenerate={onGenerate}
                onStart={() => onStart(round.id)}
                onComplete={() => onComplete(round.id)}
              />
            )}
          </div>
        </div>
      </div>
      <article className="round-sheet">
        <div className="rounds-deck__tables">
          {tables.map((pod) => (
            <PodCard
              key={pod.id}
              tournamentId={tournament.id}
              roundId={round.id}
              pod={pod}
              names={names}
              players={players}
              readOnly={finished}
              editable={round.status === 'activa'}
              roundStartedAt={round.startedAt}
              tracksKills={tournament.tracksKills !== false}
              tracksFirstBlood={tournament.tracksFirstBlood === true}
              winMethods={
                tournament.tracksWinMethod ? enabledWinMethods(tournament.winMethods) : []
              }
              format={tournament.format}
              suggestedPoints={suggestedPoints}
              onSave={(next) => onSavePod(round.id, next)}
            />
          ))}
        </div>
        <RestingPair players={restingPlayers(tournament, round)} />
      </article>
    </section>
  );
}
