import { playingTables } from '@/domain/freeTables';
import { isBye, partnerOf, standingPlayers } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import type { Player, ResultOutcome, RoundStatus, Tournament } from '@/domain/types';

/** Dónde está un jugador dentro de un torneo: su ronda, su mesa y su posición. */
export interface PlayerSpot {
  playerId: string;
  /** Posición en la clasificación; sin definir mientras no haya ningún resultado anotado. */
  rank?: number;
  points: number;
  /** Entre cuántos se cuenta ese puesto; con parejas fijas, entre cuántas parejas. */
  playerCount: number;
  /** Con quién juega, con parejas fijas. */
  partner?: Player;
  /** Su pareja descansa en la ronda que se está jugando. */
  resting?: boolean;
  /** La última ronda; en mesas libres, la de su mesa mientras juega. */
  round?: { number: number; status: RoundStatus };
  /** Su mesa, solo mientras la ronda está en juego. */
  table?: {
    number: number;
    opponents: Player[];
    outcome?: ResultOutcome;
    points?: number;
  };
}

const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * El participante con ese nombre. La vista pública no expone cuentas, pero un nombre no se
 * repite dentro de un torneo, así que basta para encontrar al jugador.
 */
export function findParticipant(tournament: Tournament, name: string): Player | undefined {
  return tournament.players.find((player) => sameName(player.name, name));
}

export function playerSpot(
  tournament: Tournament,
  participantName: string,
): PlayerSpot | undefined {
  const me = findParticipant(tournament, participantName);
  if (!me) return undefined;
  const rows = standings(tournament);
  const row = rows.find((item) => standingPlayers(item).some(({ id }) => id === me.id));
  const partner = partnerOf(tournament, me.id);
  const hasResults = tournament.rounds.some((round) =>
    round.pods.some((pod) => (pod.results?.length ?? 0) > 0),
  );
  // En mesas libres hay varias a la vez: la suya, si está jugando.
  const round = tournament.freeTables
    ? playingTables(tournament).find((item) => item.pods[0].playerIds.includes(me.id))
    : tournament.rounds.at(-1);
  const seat =
    round?.status === 'activa'
      ? round.pods.find((item) => item.playerIds.includes(me.id))
      : undefined;
  const resting = seat !== undefined && isBye(tournament, seat);
  const pod = resting ? undefined : seat;
  const result = pod?.results?.find((item) => item.playerId === me.id);
  return {
    playerId: me.id,
    rank: hasResults ? row?.rank : undefined,
    points: row?.points ?? 0,
    playerCount: tournament.fixedPairs
      ? rows.filter((item) => standingPlayers(item).every((player) => player.active)).length
      : tournament.players.filter((player) => player.active).length,
    ...(partner ? { partner } : {}),
    ...(resting ? { resting } : {}),
    round: round ? { number: round.number, status: round.status } : undefined,
    table: pod
      ? {
          number: pod.number,
          opponents: tournament.players.filter(
            ({ id }) => id !== me.id && id !== partner?.id && pod.playerIds.includes(id),
          ),
          outcome: result?.outcome,
          points: result?.points,
        }
      : undefined,
  };
}

/** Quienes terminaron primeros (pueden ser varios si empatan). */
export function tournamentWinners(tournament: Tournament): string[] {
  const hasResults = tournament.rounds.some((round) =>
    round.pods.some((pod) => (pod.results?.length ?? 0) > 0),
  );
  if (!hasResults) return [];
  return standings(tournament)
    .filter((row) => row.rank === 1)
    .flatMap((row) => standingPlayers(row).map((player) => player.name));
}
