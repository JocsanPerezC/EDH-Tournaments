import {
  deletePlayingTable,
  deleteRemoteRound,
  insertRound,
  persistPod,
  persistRound,
  persistRoundMembers,
} from '@/data/tournamentRepository';
import { armTableError, nextTableNumber } from '@/domain/freeTables';
import { makePairings } from '@/domain/pairing';
import { manualParticipantNameConflicts } from '@/domain/participantNameConflicts';
import { makePairTables, pairRoundError, restedPods, swapPairs } from '@/domain/pairs';
import { pendingPods } from '@/domain/podSave';
import { reopenRoundError } from '@/domain/roundReopen';
import { standings } from '@/domain/scoring';
import { newSeed } from '@/domain/seededRandom';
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
/** Un participante manual que se llama igual que una cuenta: hay que renombrarlo antes de sentarlo. */
function nameConflict(tournament: Tournament) {
  const names = manualParticipantNameConflicts(tournament.players).map((player) => player.name);
  return names.length
    ? i18n.t('app.tournament.resolveManualNameConflict', { names: names.join(', ') })
    : undefined;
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
  | 'armTable'
  | 'cancelTable'
  | 'startRound'
  | 'setRoundStatus'
  | 'movePlayer'
  | 'swapPairs'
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
      const conflict = nameConflict(next);
      if (conflict) return conflict;
      const players = next.players.filter((player) => player.active);
      const pairError = next.fixedPairs && pairRoundError(next);
      if (pairError) return i18n.t(`app.pairs.errors.${pairError}`);
      if (players.length < 3) return i18n.t('app.tournament.errors.minimumPlayers');
      let created: Tournament['rounds'][number];
      try {
        const seed = newSeed();
        const points = Object.fromEntries(
          standings(next).map((row) => [row.player.id, row.points]),
        );
        const groups = next.fixedPairs
          ? makePairTables(next, points, seed)
          : makePairings(players, next.rounds, points, seed, next.maxTables);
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
    async armTable(id, playerIds) {
      const current = allTournaments().find((item) => item.id === id);
      if (!current) return undefined;
      const reason = armTableError(current, playerIds);
      if (reason) return i18n.t(`app.freeTables.errors.${reason}`);
      const conflict = nameConflict(current);
      if (conflict) return conflict;
      const created: Tournament['rounds'][number] = {
        id: uid(),
        // Se pueden cancelar mesas del medio: el número sigue al más alto, no a la cantidad.
        number: Math.max(0, ...current.rounds.map((round) => round.number)) + 1,
        status: 'activa',
        seed: 0,
        startedAt: new Date().toISOString(),
        pods: [{ id: uid(), number: nextTableNumber(current), playerIds }],
      };
      if (supabaseConfigured)
        try {
          await insertRound(id, created);
        } catch {
          // Pudo quedar a medias: se borra lo que haya llegado y se vuelve a leer quién está libre.
          await deleteRemoteRound(created.id).catch(() => undefined);
          await reload();
          return i18n.t('app.freeTables.armFailed');
        }
      setTournaments((items) =>
        items.map((item) =>
          item.id === id ? { ...item, rounds: [...item.rounds, created] } : item,
        ),
      );
      return undefined;
    },
    cancelTable(id, roundId) {
      mutate(
        id,
        (t) => {
          t.rounds = t.rounds.filter((round) => round.id !== roundId);
        },
        async () => {
          if (!(await deletePlayingTable(roundId)))
            throw new Error(i18n.t('app.freeTables.errors.notPlaying'));
        },
      );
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
    swapPairs(id, roundId, first, second) {
      const current = allTournaments().find((item) => item.id === id);
      const round = current?.rounds.find((item) => item.id === roundId);
      if (!current || !round || !swapPairs(current, structuredClone(round), first, second)) return;
      mutate(
        id,
        (t) => {
          swapPairs(
            t,
            t.rounds.find((r) => r.id === roundId)!,
            first,
            second,
          );
        },
        (t) => persistRoundMembers(t.rounds.find((r) => r.id === roundId)!.pods),
      );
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
          const rested = restedPods(t, round);
          round.pods = round.pods.map((pod) => rested.find((item) => item.id === pod.id) ?? pod);
          round.status = 'completada';
          round.endedAt = new Date().toISOString();
          if (round.number === t.plannedRounds)
            sessionStorage.setItem('torneos-tcg.completed-tournament', t.id);
        },
        async (t) => {
          const round = t.rounds.find((r) => r.id === roundId)!;
          for (const pod of restedPods(t, round)) await persistPod(pod);
          await persistRound(round);
        },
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
