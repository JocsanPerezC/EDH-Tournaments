import { hasCompletePodOutcomes } from '@/domain/scoring';
import { canArmTable, freeTeams, playingTables } from '@/domain/freeTables';
import { pairRoundError, pairsMode, playedPods, unpairedPlayers } from '@/domain/pairs';
import type { Tournament } from '@/domain/types';

/** Mínimo de jugadores activos para generar una ronda (una mesa es de 3 a 5). */
export const MIN_ROUND_PLAYERS = 3;
/** Dos contra dos. */
export const MIN_PAIR_PLAYERS = 4;

/** Lo próximo que tiene que hacer el organizador en un torneo activo. */
export type NextStep =
  | { kind: 'players'; activePlayers: number; min?: number }
  /** Parejas fijas: hay gente sin pareja y así no se puede armar la ronda o la mesa. */
  | { kind: 'pairs'; unpaired: number }
  /** Parejas que cambian: son impares, así que alguien se quedaría sin con quién jugar. */
  | { kind: 'even'; activePlayers: number }
  | { kind: 'generate'; round: number }
  | { kind: 'start'; round: number }
  | { kind: 'results'; round: number; tablesWithResults: number; tables: number }
  /** Mesas libres: no hay un paso siguiente, sino mesas jugando y personas (o parejas) libres. */
  | { kind: 'tables'; playing: number; free: number; canArm: boolean; pairs?: boolean }
  | { kind: 'close' };

/** Si ya se puede finalizar: sin rondas ni mesas a medias (y, en un evento, con algo jugado). */
export const canFinishTournament = (tournament: Tournament) =>
  tournament.status !== 'finalizado' &&
  (!tournament.eventId || tournament.rounds.length > 0) &&
  (tournament.freeTables
    ? playingTables(tournament).length === 0
    : tournament.rounds.every((round) => round.status === 'completada'));

/**
 * Sigue el flujo de Rondas: generar (borrador) → iniciar (activa) → registrar resultados →
 * completar; con todas las rondas planificadas completadas, solo falta cerrar el torneo.
 */
export function nextStep(tournament: Tournament): NextStep {
  if (tournament.freeTables) return freeTablesStep(tournament);
  const rounds = [...tournament.rounds].sort((first, second) => first.number - second.number);
  const last = rounds.at(-1);
  if (last?.status === 'activa') {
    const tables = playedPods(last.pods);
    return {
      kind: 'results',
      round: last.number,
      tables: tables.length,
      tablesWithResults: tables.filter((pod) =>
        hasCompletePodOutcomes(pod, tournament.tracksKills !== false),
      ).length,
    };
  }
  if (last?.status === 'borrador') return { kind: 'start', round: last.number };
  const completed = rounds.filter((round) => round.status === 'completada').length;
  if (completed >= tournament.plannedRounds) return { kind: 'close' };
  const activePlayers = tournament.players.filter((player) => player.active).length;
  if (pairsMode(tournament)) {
    if (activePlayers < MIN_PAIR_PLAYERS)
      return { kind: 'players', activePlayers, min: MIN_PAIR_PLAYERS };
    const error = pairRoundError(tournament);
    if (error === 'odd') return { kind: 'even', activePlayers };
    if (error) return { kind: 'pairs', unpaired: unpairedPlayers(tournament).length };
  }
  if (activePlayers < MIN_ROUND_PLAYERS) return { kind: 'players', activePlayers };
  return { kind: 'generate', round: (last?.number ?? 0) + 1 };
}

function freeTablesStep(tournament: Tournament): NextStep {
  const playing = playingTables(tournament).length;
  const canArm = canArmTable(tournament);
  if (!tournament.rounds.length) {
    const activePlayers = tournament.players.filter((player) => player.active).length;
    const inPairs = pairsMode(tournament) !== undefined;
    if (activePlayers < (inPairs ? MIN_PAIR_PLAYERS : MIN_ROUND_PLAYERS))
      return { kind: 'players', activePlayers, ...(inPairs ? { min: MIN_PAIR_PLAYERS } : {}) };
  }
  const unpaired = tournament.fixedPairs ? unpairedPlayers(tournament).length : 0;
  if (unpaired && !playing && !canArm) return { kind: 'pairs', unpaired };
  return {
    kind: 'tables',
    playing,
    free: freeTeams(tournament).length,
    canArm,
    ...(tournament.fixedPairs ? { pairs: true } : {}),
  };
}
