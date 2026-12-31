import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { PageLine } from '@/components/layout/PageLine';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { restedPods } from '@/domain/pairs';
import { pendingPods, podSaveError, preparePodForSave } from '@/domain/podSave';
import { normalizeName, type Pod, type Tournament } from '@/domain/types';
import { TrialCustomize } from '@/features/trial/components/TrialCustomize';
import { TrialFinish } from '@/features/trial/components/TrialFinish';
import { TrialNav, type TrialTab } from '@/features/trial/components/TrialNav';
import { TrialPlayers } from '@/features/trial/components/TrialPlayers';
import { TrialRounds } from '@/features/trial/components/TrialRounds';
import { TrialShare } from '@/features/trial/components/TrialShare';
import { TrialShell } from '@/features/trial/components/TrialShell';
import { TrialStandings } from '@/features/trial/components/TrialStandings';
import { TrialStatistics } from '@/features/trial/components/TrialStatistics';
import { addRound, createTrial, namesFrom } from '@/features/trial/trialTournament';
import { pairingErrorMessage, pairsMessage } from '@/state/tournamentMessages';

/**
 * Torneo de prueba sin cuenta: arranca armado, vive solo en memoria y tiene las mesas de uno real.
 * Lo que pide cuenta se ve con candado, para saber qué hay detrás.
 */
export function TrialPage() {
  const { t } = useTranslation();
  const newTrial = () =>
    createTrial(t('landing.trial.sampleName'), namesFrom(t('landing.trial.samplePlayers')));
  const [tournament, setTournament] = useState<Tournament>(newTrial);
  const [view, setView] = useState<TrialTab | 'finish'>('rounds');
  const [customizing, setCustomizing] = useState(false);

  const show = (next: TrialTab | 'finish') => {
    setView(next);
    window.scrollTo(0, 0);
  };
  const updateRound = (roundId: string, change: Partial<Tournament['rounds'][number]>) =>
    setTournament((current) => ({
      ...current,
      rounds: current.rounds.map((round) =>
        round.id === roundId ? { ...round, ...change } : round,
      ),
    }));

  /** Empieza de nuevo con el mismo nombre y las mismas reglas. */
  function restart(names = tournament.players.map((player) => player.name)) {
    setTournament(createTrial(tournament.name, names, tournament));
    show('rounds');
  }

  /** Cambia un nombre; devuelve el motivo si no se puede. */
  function renamePlayer(playerId: string, name: string) {
    const clean = name.trim();
    if (!clean) return t('app.tournament.errors.nameRequired');
    if (
      tournament.players.some(
        (player) => player.id !== playerId && normalizeName(player.name) === normalizeName(clean),
      )
    )
      return t('app.tournament.errors.nameTaken');
    setTournament((current) => ({
      ...current,
      players: current.players.map((player) =>
        player.id === playerId ? { ...player, name: clean } : player,
      ),
    }));
    showToast(t('app.tournament.playerUpdated'));
    return undefined;
  }

  function generateRound() {
    const reason = pairsMessage(tournament);
    if (reason) return showToast(reason, true);
    try {
      setTournament(addRound(tournament));
      showToast(t('app.tournament.roundGenerated'));
    } catch (reason) {
      showToast(pairingErrorMessage(reason), true);
    }
  }

  function startRound(roundId: string) {
    updateRound(roundId, { status: 'activa', startedAt: new Date().toISOString() });
    showToast(t('app.tournament.roundStarted'));
  }

  /** Guarda una mesa con la misma validación y preparación que el torneo real. */
  function savePod(roundId: string, pod: Pod) {
    const reason = podSaveError(tournament, pod);
    if (reason) return t(`app.messages.${reason}`);
    setTournament((current) => ({
      ...current,
      rounds: current.rounds.map((round) =>
        round.id === roundId
          ? {
              ...round,
              pods: round.pods.map((item) =>
                item.id === pod.id ? preparePodForSave(current, pod) : item,
              ),
            }
          : round,
      ),
    }));
    const round = tournament.rounds.find((item) => item.id === roundId);
    return t('app.tournament.resultSaved', { round: round?.number, table: pod.number });
  }

  function completeRound(roundId: string) {
    const round = tournament.rounds.find((item) => item.id === roundId);
    if (!round) return;
    const pending = pendingPods(tournament, round.pods).length;
    if (pending) return showToast(t('landing.trial.pendingTables', { count: pending }), true);
    const rested = restedPods(tournament, round);
    updateRound(roundId, {
      status: 'completada',
      endedAt: new Date().toISOString(),
      pods: round.pods.map((pod) => rested.find((item) => item.id === pod.id) ?? pod),
    });
    // La última ronda cierra la prueba: no hay nada más que jugar.
    if (round.number >= tournament.plannedRounds)
      return setTournament((current) => ({ ...current, status: 'finalizado' }));
    showToast(t('app.tournament.roundCompleted'));
  }

  return (
    <TrialShell>
      <main className="trial-page">
        <PageLine
          title={<h1>{tournament.name}</h1>}
          side={
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--secondary app-button--icon"
              aria-label={t('landing.trial.customize')}
              title={t('landing.trial.customize')}
              aria-haspopup="dialog"
              onClick={() => setCustomizing(true)}
            >
              <Pencil size={18} aria-hidden />
            </Button>
          }
        />
        <TrialNav value={view} onChange={show} />
        <p className="trial-note">
          <span className="trial-tag">{t('landing.trial.tag')}</span>
          <span>
            {t('landing.trial.summary', {
              format: tournament.format,
              count: tournament.players.length,
            })}
          </span>
        </p>
        {view === 'players' && (
          <TrialPlayers tournament={tournament} onRename={renamePlayer} onNewGroup={restart} />
        )}
        {view === 'rounds' && (
          <TrialRounds
            tournament={tournament}
            onGenerate={generateRound}
            onStart={startRound}
            onComplete={completeRound}
            onSavePod={savePod}
            onStandings={() => show('standings')}
            onFinish={() => show('finish')}
          />
        )}
        {view === 'standings' && (
          <TrialStandings tournament={tournament} onRounds={() => show('rounds')} />
        )}
        {view === 'statistics' && <TrialStatistics player={tournament.players[0]} />}
        {view === 'share' && <TrialShare />}
        {view === 'finish' && (
          <TrialFinish
            tournament={tournament}
            onStandings={() => show('standings')}
            onRestart={() => restart()}
          />
        )}
      </main>
      {customizing && (
        <TrialCustomize
          tournament={tournament}
          onClose={() => setCustomizing(false)}
          onSave={(change) => {
            setTournament((current) => ({ ...current, ...change }));
            setCustomizing(false);
            showToast(t('landing.trial.customized'));
          }}
        />
      )}
    </TrialShell>
  );
}
