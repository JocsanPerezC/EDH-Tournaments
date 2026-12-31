import { useLocation, useParams } from 'react-router-dom';
import { enabledWinMethods } from '@/domain/winMethods';
import { matchPartners, pairsMode, playedPods, podSides, restingPlayers } from '@/domain/pairs';
import { lastOutcomePoints } from '@/domain/podEntry';
import { pendingPods } from '@/domain/podSave';
import { reopenRoundError } from '@/domain/roundReopen';
import { reportState, type TableReport } from '@/domain/tableReport';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTournaments } from '@/state/TournamentContext';
import { useTableReports } from '@/features/tournaments/useTableReports';
import { dealRound } from '@/lib/appearance/screenMotion';
import { useUnsavedWarning } from '@/lib/useUnsavedWarning';
import { supabaseConfigured } from '@/lib/supabase/client';
import { showToast } from '@/components/ui/toast';
import type { Tournament } from '@/domain/types';
import { Notice } from '@/components/feedback/Notice';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { RoundAction } from '@/components/tournament/RoundAction';
import { RoundPath } from '@/components/tournament/RoundPath';
import { RoundMenu } from '@/features/tournaments/components/RoundMenu';
import { RoundNote } from '@/features/tournaments/components/RoundNote';
import {
  DraftPairTable,
  DraftRestingPair,
  type PairSwap,
} from '@/features/tournaments/components/DraftPairTable';
import { DraftPodCard } from '@/features/tournaments/components/DraftPodCard';
import { PodCard } from '@/components/tournament/PodCard';
import { RestingPair } from '@/components/tournament/RestingPair';
import i18n from '@/i18n';

import { Current } from '@/features/tournaments/currentTournament';

type ActionFeedbackState = 'idle' | 'loading' | 'success';
type Round = Tournament['rounds'][number];
/** Aviso de la pantalla: el error lo dice quien lo produce, no se adivina por el texto. */
type Message = { text: string; error: boolean };

export function Rounds() {
  const tournament = Current();
  const { id } = useParams();
  const {
    generateRound,
    deleteLastRound,
    startRound,
    completeRound,
    movePlayer,
    swapPairs,
    reopenRound,
  } = useTournaments();
  const [message, setMessage] = useState<Message>();
  const [deletingLast, setDeletingLast] = useState(false);
  const [roundToComplete, setRoundToComplete] = useState<Round>();
  const [roundToReopen, setRoundToReopen] = useState<Round>();
  // El camino de rondas del Resumen dice cuál abrir.
  const { state } = useLocation() as { state: { roundId?: string } | null };
  const [selectedRoundId, setSelectedRoundId] = useState(state?.roundId);
  // Al generarse o borrarse una ronda se vuelve a mostrar la última.
  const [roundCount, setRoundCount] = useState(tournament.rounds.length);
  if (roundCount !== tournament.rounds.length) {
    setRoundCount(tournament.rounds.length);
    setSelectedRoundId(undefined);
  }
  const [draggedPlayer, setDraggedPlayer] = useState<string>();
  const [dropTargetPod, setDropTargetPod] = useState<string>();
  const [movingPlayer, setMovingPlayer] = useState<string>();
  const [generation, setGeneration] = useState<ActionFeedbackState>('idle');
  const roundGenerationTimer = useRef<number | undefined>(undefined);
  const [roundStatusFeedback, setRoundStatusFeedback] = useState<string>();
  const roundStatusFeedbackTimer = useRef<number | undefined>(undefined);
  const last = tournament.rounds.at(-1);
  const finished = tournament.status === 'finalizado';
  const mode = pairsMode(tournament);
  const openRoundNow = tournament.rounds.find((round) => round.status !== 'completada');
  const canGenerate =
    !finished && !openRoundNow && tournament.rounds.length < tournament.plannedRounds;
  const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
  const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const selectedRound = tournament.rounds.find((round) => round.id === selectedRoundId) ?? last;
  const pending = selectedRound ? pendingPods(tournament, selectedRound.pods) : [];
  const suggestedPoints = lastOutcomePoints(
    tournament.rounds.flatMap((round) => playedPods(round.pods)),
  );
  const { reports, review } = useTableReports(
    tournament.id,
    supabaseConfigured && !finished && selectedRound?.status === 'activa',
  );
  const tables = playedPods(selectedRound?.pods ?? []);
  const resting = selectedRound ? restingPlayers(tournament, selectedRound) : [];
  const reportOf = (pod: Round['pods'][number]) => {
    const report = reports.find((item) => item.podId === pod.id);
    const sides = report && podSides(tournament, pod);
    return sides ? { ...report, results: matchPartners(report.results, sides) } : report;
  };
  const reportCount = tables.filter(
    (pod) => reportState(tournament, pod, reportOf(pod)) === 'waiting',
  ).length;
  const reviewReport = (report: TableReport, status: 'used' | 'discarded') =>
    review(report, status).then(
      () => {
        if (status === 'discarded') showToast(i18n.t('app.tournament.tableReport.discarded'));
      },
      () => {
        // Si la mesa ya se guardó con él, no hace falta avisar: deja de salir por ser igual.
        if (status === 'discarded')
          showToast(i18n.t('app.tournament.tableReport.discardFailed'), true);
      },
    );
  const canReopen =
    selectedRound !== undefined && reopenRoundError(tournament, selectedRound) === undefined;
  const say = (text: string, error = false) => setMessage({ text, error });
  // Mesas con cambios sin guardar: se confirma antes de cambiar de ronda, porque se pierden.
  const [dirtyPods, setDirtyPods] = useState<Record<string, boolean>>({});
  const [roundToOpen, setRoundToOpen] = useState<string>();
  const unsavedTables = tables.filter((pod) => dirtyPods[pod.id]).map((pod) => pod.number);
  const markDirty = (podId: string, dirty: boolean) =>
    setDirtyPods((current) => {
      if (Boolean(current[podId]) === dirty) return current;
      const next = { ...current };
      if (dirty) next[podId] = true;
      else delete next[podId];
      return next;
    });
  const sheet = useRef<HTMLElement>(null);
  /** La ronda desde la que se pasó a otra con un toque: solo entonces se reparten las mesas. */
  const roundBefore = useRef<number | undefined>(undefined);
  const showRound = (roundId?: string) => {
    if (roundId !== selectedRound?.id) roundBefore.current = selectedRound?.number;
    setSelectedRoundId(roundId);
  };
  useLayoutEffect(() => {
    if (sheet.current && selectedRound && roundBefore.current !== undefined)
      dealRound(sheet.current, selectedRound.number > roundBefore.current);
    roundBefore.current = undefined;
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- Solo al cambiar de ronda.
  }, [selectedRound?.id]);
  const openRound = (roundId: string) => {
    if (unsavedTables.length) setRoundToOpen(roundId);
    else showRound(roundId);
  };

  // Recargar o cerrar la pestaña también los perdería: el navegador pregunta antes.
  useUnsavedWarning(unsavedTables.length > 0);

  useEffect(
    () => () => {
      if (roundGenerationTimer.current) window.clearTimeout(roundGenerationTimer.current);
      if (roundStatusFeedbackTimer.current) window.clearTimeout(roundStatusFeedbackTimer.current);
    },
    [],
  );

  const showRoundStatusFeedback = (roundId: string) => {
    setRoundStatusFeedback(roundId);
    if (roundStatusFeedbackTimer.current) window.clearTimeout(roundStatusFeedbackTimer.current);
    roundStatusFeedbackTimer.current = window.setTimeout(
      () => setRoundStatusFeedback(undefined),
      360,
    );
  };

  const generateNextRound = async () => {
    setGeneration('loading');
    const error = await generateRound(id!);
    if (error) {
      say(error, true);
      setGeneration('idle');
      return;
    }
    say(i18n.t('app.tournament.roundGenerated'));
    setGeneration('success');
    roundGenerationTimer.current = window.setTimeout(() => setGeneration('idle'), 460);
  };

  const startOpenRound = () => {
    if (!openRoundNow) return;
    // Quien veía una ronda anterior pasa a la que acaba de empezar.
    setSelectedRoundId(undefined);
    const error = startRound(id!, openRoundNow.id);
    say(error ?? i18n.t('app.tournament.roundStarted'), Boolean(error));
    if (!error) showRoundStatusFeedback(openRoundNow.id);
  };

  const goToPod = (podId: string) => {
    const element = document.getElementById(`pod-${podId}`);
    element?.scrollIntoView({ block: 'start' });
    element?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  };

  const move = (round: Round, playerId: string, targetPodId: string) => {
    const error = movePlayer(id!, round.id, playerId, targetPodId);
    if (error) say(error, true);
    setMovingPlayer(undefined);
    setDraggedPlayer(undefined);
    setDropTargetPod(undefined);
  };

  const pairSwap: PairSwap = {
    moving: movingPlayer,
    dragged: draggedPlayer,
    onSelect: setMovingPlayer,
    onDrag: (playerId) => {
      setDraggedPlayer(playerId);
      setMovingPlayer(undefined);
    },
    onSwap: (first, second) => {
      swapPairs(id!, selectedRound!.id, first, second);
      setMovingPlayer(undefined);
      setDraggedPlayer(undefined);
    },
  };

  return (
    <section className="rounds-deck">
      <div className="app-panel round-top">
        <h2 className="sr-only">{i18n.t('app.tournament.roundsAndTables')}</h2>
        <RoundPath
          rounds={tournament.rounds}
          planned={tournament.plannedRounds}
          selectedId={selectedRound?.id}
          onOpen={openRound}
        />
        <div className="round-top__side">
          <RoundNote
            round={selectedRound}
            pairs={mode}
            pendingCount={pending.length}
            reportCount={reportCount}
            last={
              selectedRound?.id === last?.id && tournament.rounds.length >= tournament.plannedRounds
            }
            justChanged={
              roundStatusFeedback !== undefined && roundStatusFeedback === selectedRound?.id
            }
          />
          <div className="round-top__actions">
            {!finished && (openRoundNow || canGenerate || generation !== 'idle') && (
              <RoundAction
                // Recién generada, el botón espera un momento antes de pasar a «Iniciar ronda».
                openRound={generation === 'idle' ? openRoundNow : undefined}
                viewingOther={selectedRound?.id !== openRoundNow?.id}
                generating={generation === 'loading'}
                busy={generation !== 'idle'}
                onGenerate={() => void generateNextRound()}
                onStart={startOpenRound}
                onComplete={() => {
                  setSelectedRoundId(undefined);
                  setRoundToComplete(openRoundNow);
                }}
              />
            )}
            <RoundMenu
              round={selectedRound}
              publicSlug={tournament.publicSlug}
              pairs={mode}
              canReopen={canReopen}
              onReopen={() => setRoundToReopen(selectedRound)}
              onDelete={
                selectedRound && selectedRound.id === last?.id && !finished
                  ? () => setDeletingLast(true)
                  : undefined
              }
            />
          </div>
        </div>
      </div>
      {message && <Notice error={message.error}>{message.text}</Notice>}
      {selectedRound ? (
        <article
          ref={sheet}
          className={`round-sheet ${
            generation === 'success' && selectedRound.id === last?.id
              ? 'round-sheet--generated'
              : ''
          } ${roundStatusFeedback === selectedRound.id ? 'round-sheet--status-feedback' : ''}`}
        >
          <div className="rounds-deck__tables">
            {tables.map((pod) => {
              const sides = podSides(tournament, pod);
              // Si las parejas cambian, cada quien se mueve por su cuenta.
              const movable = sides ?? (mode && pod.playerIds.map((playerId) => [playerId]));
              if (selectedRound.status === 'borrador' && movable)
                return (
                  <DraftPairTable
                    key={pod.id}
                    pod={pod}
                    sides={movable}
                    round={selectedRound}
                    names={names}
                    players={players}
                    swap={pairSwap}
                  />
                );
              return selectedRound.status === 'borrador' ? (
                <DraftPodCard
                  key={pod.id}
                  pod={pod}
                  pods={selectedRound.pods}
                  names={names}
                  players={players}
                  draggedPlayer={draggedPlayer}
                  movingPlayer={movingPlayer}
                  isDropTarget={dropTargetPod === pod.id}
                  onDragStart={(playerId) => {
                    setDraggedPlayer(playerId);
                    setMovingPlayer(undefined);
                    setDropTargetPod(undefined);
                  }}
                  onDragEnter={() => {
                    if (draggedPlayer && !pod.playerIds.includes(draggedPlayer))
                      setDropTargetPod(pod.id);
                  }}
                  onDragEnd={() => {
                    setDraggedPlayer(undefined);
                    setDropTargetPod(undefined);
                  }}
                  onDrop={(playerId) => move(selectedRound, playerId, pod.id)}
                  onSelect={setMovingPlayer}
                  onMove={(playerId, targetPodId) => move(selectedRound, playerId, targetPodId)}
                />
              ) : (
                <PodCard
                  key={pod.id}
                  tournamentId={id!}
                  roundId={selectedRound.id}
                  pod={pod}
                  readOnly={finished || selectedRound.status !== 'activa'}
                  names={names}
                  players={players}
                  editable={selectedRound.status === 'activa'}
                  roundStartedAt={selectedRound.startedAt}
                  tracksKills={tournament.tracksKills !== false}
                  tracksFirstBlood={tournament.tracksFirstBlood === true}
                  winMethods={
                    tournament.tracksWinMethod ? enabledWinMethods(tournament.winMethods) : []
                  }
                  format={tournament.format}
                  sides={sides}
                  suggestedPoints={suggestedPoints}
                  onSaved={() => setMessage(undefined)}
                  onDirtyChange={(dirty) => markDirty(pod.id, dirty)}
                  report={reportOf(pod)}
                  onReview={(report, status) => void reviewReport(report, status)}
                />
              );
            })}
          </div>
          {resting.length > 0 &&
            (selectedRound.status === 'borrador' && mode === 'fixed' ? (
              <DraftRestingPair players={resting} swap={pairSwap} />
            ) : (
              <RestingPair players={resting} />
            ))}
        </article>
      ) : (
        <div className="app-empty-state">
          {mode === 'fixed'
            ? i18n.t('app.pairs.noRounds')
            : mode === 'changing'
              ? i18n.t('app.pairs.noRoundsChanging')
              : i18n.t('app.tournament.noRounds')}
        </div>
      )}
      {deletingLast && last && (
        <ConfirmModal
          title={i18n.t('app.tournament.deleteLastTitle')}
          description={
            last.pods.some((p) => p.results?.length)
              ? i18n.t('app.tournament.deleteLastWithResults')
              : i18n.t('app.tournament.deleteLastDescription')
          }
          confirmLabel={i18n.t('app.tournament.deleteRound')}
          destructive
          onClose={() => setDeletingLast(false)}
          onConfirm={() => {
            const error = deleteLastRound(id!);
            say(error ?? i18n.t('app.tournament.lastRoundDeleted'), Boolean(error));
            setDeletingLast(false);
          }}
        />
      )}
      {roundToComplete && (
        <ConfirmModal
          title={i18n.t('app.tournament.completeTitle', { number: roundToComplete.number })}
          description={i18n.t('app.tournament.completeDescription')}
          confirmLabel={i18n.t('app.tournament.endRound')}
          onClose={() => setRoundToComplete(undefined)}
          onConfirm={() => {
            const error = completeRound(id!, roundToComplete.id);
            say(error ?? i18n.t('app.tournament.roundCompleted'), Boolean(error));
            if (!error) showRoundStatusFeedback(roundToComplete.id);
            // Lleva a la primera mesa que falta para que se vea qué completar.
            const firstPending = pendingPods(tournament, roundToComplete.pods)[0];
            setRoundToComplete(undefined);
            if (error && firstPending) window.setTimeout(() => goToPod(firstPending.id));
          }}
        />
      )}
      {roundToOpen && (
        <ConfirmModal
          title={i18n.t('app.tournament.unsavedTitle')}
          description={i18n.t('app.tournament.unsavedDescription', {
            count: unsavedTables.length,
            tables: unsavedTables.join(', '),
          })}
          confirmLabel={i18n.t('app.tournament.unsavedLeave')}
          destructive
          onClose={() => setRoundToOpen(undefined)}
          onConfirm={() => {
            showRound(roundToOpen);
            setDirtyPods({});
            setRoundToOpen(undefined);
          }}
        />
      )}
      {roundToReopen && (
        <ConfirmModal
          title={i18n.t('app.tournament.reopenTitle', { number: roundToReopen.number })}
          description={i18n.t('app.tournament.reopenDescription')}
          confirmLabel={i18n.t('app.tournament.reopenRound')}
          onClose={() => setRoundToReopen(undefined)}
          onConfirm={() => {
            const error = reopenRound(id!, roundToReopen.id);
            say(error ?? i18n.t('app.tournament.roundReopened'), Boolean(error));
            if (!error) showRoundStatusFeedback(roundToReopen.id);
            setRoundToReopen(undefined);
          }}
        />
      )}
    </section>
  );
}
