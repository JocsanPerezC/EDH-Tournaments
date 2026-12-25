import {
  deleteRemoteRound,
  insertRound,
  persistRound,
  persistRoundMembers,
} from '@/data/tournamentRepository';
import { makePairings } from '@/domain/pairing';
import { manualParticipantNameConflicts } from '@/domain/participantNameConflicts';
import { pendingPods } from '@/domain/podSave';
import { reopenRoundError } from '@/domain/roundReopen';
import { standings } from '@/domain/scoring';
import { uid, type Tournament } from '@/domain/types';
import i18n from '@/i18n';
import { supabaseConfigured } from '@/lib/supabase/client';
import { pairingErrorMessage } from '@/state/tournamentMessages';
import type { TournamentActionsContext, TournamentStore } from '@/state/tournamentStore';

const findRound = (tournaments: Tournament[], id: string, roundId: string) =>
  tournaments.find((item) => item.id === id)?.rounds.find((r) => r.id === roundId);
/** Si se puede pasar a un jugador a otra mesa de una ronda en borrador (mesas de 3 a 5). */
function moveCheck(
  round: Tournament['rounds'][number] | undefined,
  playerId: string,
  targetPodId: string,
): { allowed: boolean; error?: string } {
  const source = round?.pods.find((pod) => pod.playerIds.includes(playerId));
  const target = round?.pods.find((pod) => pod.id === targetPodId);
  // Soltarlo en su propia mesa o fuera de un borrador no cambia nada y no es un error.
  if (!round || round.status !== 'borrador' || !source || !target || source === target)
    return { allowed: false };
  if (source.playerIds.length <= 3)
    return { allowed: false, error: i18n.t('app.tournament.errors.tableMinimum') };
  if (target.playerIds.length >= 5)
    return { allowed: false, error: i18n.t('app.tournament.errors.tableMaximum') };
  return { allowed: true };
}
/** Rondas: generar, iniciar, mover jugadores, terminar, reabrir y borrar. */
export function roundActions(
  { current: allTournaments, setTournaments, mutate }: TournamentActionsContext,
  {
    reload,
    isSaving,
  }: {
    /** Vuelve a leer los torneos de Supabase. */
    reload: () => Promise<void>;
    /** Hay guardados en camino. */
    isSaving: () => boolean;
  },
): Pick<
  TournamentStore,
  | 'generateRound'
  | 'startRound'
  | 'setRoundStatus'
  | 'movePlayer'
  | 'completeRound'
  | 'reopenRound'
  | 'deleteLastRound'
> {
  return {
    async generateRound(id) {
      const current = allTournaments().find((item) => item.id === id);
      if (!current) return;
      const next = structuredClone(current);
      if (next.status === 'finalizado') return i18n.t('app.tournament.errors.readOnly');
      if (next.rounds.some((round) => round.status !== 'completada'))
        return i18n.t('app.tournament.errors.roundOpen');
      if (next.rounds.length >= next.plannedRounds)
        return i18n.t('app.tournament.errors.allRounds');
      const duplicateManualPlayers = manualParticipantNameConflicts(next.players);
      if (duplicateManualPlayers.length)
        return i18n.t('app.tournament.resolveManualNameConflict', {
          names: duplicateManualPlayers.map((player) => player.name).join(', '),
        });
      const players = next.players.filter((player) => player.active);
      if (players.length < 3) return i18n.t('app.tournament.errors.minimumPlayers');
      let created: Tournament['rounds'][number];
      try {
        const seed = Math.floor(Math.random() * 2 ** 31);
        const points = Object.fromEntries(
          standings(next).map((row) => [row.player.id, row.points]),
        );
        const groups = makePairings(players, next.rounds, points, seed, next.maxTables);
        created = {
          id: uid(),
          number: next.rounds.length + 1,
          status: 'borrador',
          seed,
          pods: groups.map((playerIds, index) => ({ id: uid(), number: index + 1, playerIds })),
        };
        next.rounds.push(created);
      } catch (reason) {
        return pairingErrorMessage(reason);
      }
      if (supabaseConfigured)
        try {
          await insertRound(next.id, created);
        } catch (reason) {
          await reload();
          const message =
            reason instanceof Error
              ? reason.message
              : i18n.t('app.tournament.errors.generateFailed');
          return message.includes('Rename the manual participant')
            ? i18n.t('app.tournament.resolveManualNameConflictFallback')
            : message;
        }
      setTournaments((items) => items.map((item) => (item.id === id ? next : item)));
      return undefined;
    },
    startRound(id, roundId) {
      const current = findRound(allTournaments(), id, roundId);
      if (!current) return undefined;
      if (current.status !== 'borrador') return i18n.t('app.tournament.errors.roundAlreadyStarted');
      mutate(
        id,
        (t) => {
          const round = t.rounds.find((r) => r.id === roundId);
          if (round?.status !== 'borrador') return;
          round.status = 'activa';
          round.startedAt = new Date().toISOString();
          round.endedAt = undefined;
        },
        (t) => persistRound(t.rounds.find((r) => r.id === roundId)!),
      );
      return undefined;
    },
    setRoundStatus(id, roundId, status) {
      mutate(
        id,
        (t) => {
          const round = t.rounds.find((r) => r.id === roundId);
          if (round) round.status = status;
        },
        (t) => persistRound(t.rounds.find((r) => r.id === roundId)!),
      );
    },
    movePlayer(id, roundId, playerId, targetPodId) {
      const check = moveCheck(findRound(allTournaments(), id, roundId), playerId, targetPodId);
      if (!check.allowed) return check.error;
      mutate(
        id,
        (t) => {
          const round = t.rounds.find((r) => r.id === roundId);
          if (!moveCheck(round, playerId, targetPodId).allowed) return;
          const source = round!.pods.find((pod) => pod.playerIds.includes(playerId))!;
          source.playerIds = source.playerIds.filter((item) => item !== playerId);
          round!.pods.find((pod) => pod.id === targetPodId)!.playerIds.push(playerId);
        },
        (t) => persistRoundMembers(t.rounds.find((r) => r.id === roundId)!.pods),
      );
      return undefined;
    },
    completeRound(id, roundId) {
      if (isSaving()) return i18n.t('app.tournament.errors.savingResults');
      const current = allTournaments().find((item) => item.id === id);
      const currentRound = current?.rounds.find((r) => r.id === roundId);
      if (!current || !currentRound || currentRound.status === 'completada') return undefined;
      if (currentRound.status !== 'activa') return i18n.t('app.tournament.errors.startFirst');
      const pending = pendingPods(current, currentRound.pods);
      if (pending.length)
        return i18n.t('app.messages.podsPending', {
          count: pending.length,
          tables: pending.map((pod) => pod.number).join(', '),
        });
      mutate(
        id,
        (t) => {
          const round = t.rounds.find((r) => r.id === roundId);
          if (round?.status !== 'activa' || pendingPods(t, round.pods).length) return;
          round.status = 'completada';
          round.endedAt = new Date().toISOString();
          if (round.number === t.plannedRounds)
            sessionStorage.setItem('torneos-tcg.completed-tournament', t.id);
        },
        (t) => persistRound(t.rounds.find((r) => r.id === roundId)!),
      );
      return undefined;
    },
    reopenRound(id, roundId) {
      const current = allTournaments().find((item) => item.id === id);
      const round = current?.rounds.find((item) => item.id === roundId);
      if (!current || !round) return undefined;
      const reason = reopenRoundError(current, round);
      if (reason) return i18n.t(`app.tournament.reopenErrors.${reason}`);
      mutate(
        id,
        (t) => {
          const target = t.rounds.find((r) => r.id === roundId);
          if (!target) return;
          target.status = 'activa';
          target.endedAt = undefined;
        },
        (t) => persistRound(t.rounds.find((r) => r.id === roundId)!),
      );
      // Terminar la última ronda deja pendiente ir a la clasificación; reabierta, ya no.
      if (sessionStorage.getItem('torneos-tcg.completed-tournament') === id)
        sessionStorage.removeItem('torneos-tcg.completed-tournament');
      return undefined;
    },
    deleteLastRound(id) {
      const deleted = allTournaments()
        .find((item) => item.id === id)
        ?.rounds.at(-1);
      if (!deleted) return i18n.t('app.tournament.errors.noRounds');
      mutate(
        id,
        (t) => {
          if (t.rounds.at(-1)?.id === deleted.id) t.rounds.pop();
        },
        () => deleteRemoteRound(deleted.id),
      );
      return undefined;
    },
  };
}
