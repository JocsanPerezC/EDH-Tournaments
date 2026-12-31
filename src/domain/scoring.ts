import { activeTieBreakers, DEFAULT_TIE_BREAKERS, type TieBreaker } from '@/domain/tieBreakers';
import { isBye, pairsOf, partnerOf } from '@/domain/pairs';
import { podDuration } from '@/domain/timing';
import type { Pod, Standing, Tournament } from '@/domain/types';

export function isValidPodResult(pod: Pod, tracksKills = true): boolean {
  const results = pod.results ?? [];
  if (
    results.length !== pod.playerIds.length ||
    results.some(
      (r) =>
        r.points < 0 ||
        !Number.isInteger(r.points) ||
        (tracksKills && (r.kills < 0 || r.kills > 5 || !Number.isInteger(r.kills))),
    )
  )
    return false;
  if (
    new Set(results.map((r) => r.playerId)).size !== pod.playerIds.length ||
    !results.every((r) => pod.playerIds.includes(r.playerId))
  )
    return false;
  return true;
}

export function hasCompletePodOutcomes(pod: Pod, tracksKills = true): boolean {
  return (
    isValidPodResult(pod, tracksKills) && (pod.results ?? []).every((result) => result.outcome)
  );
}

/** Cada puesto es de una persona o, con parejas fijas, de las dos que juegan juntas. */
export function standings(tournament: Tournament): Standing[] {
  const tracksKills = tournament.tracksKills !== false;
  const tracksFirstBlood = tournament.tracksFirstBlood === true;
  const stat = Object.fromEntries(
    tournament.players.map((player) => [
      player.id,
      {
        points: 0,
        kills: 0,
        firstBloods: 0,
        roundsPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        opponents: [] as string[],
        winTimes: [] as number[],
      },
    ]),
  );
  for (const round of tournament.rounds)
    for (const pod of round.pods)
      if (isValidPodResult(pod, tracksKills)) {
        const hasCompleteOutcomes = hasCompletePodOutcomes(pod, tracksKills);
        for (const result of pod.results ?? []) {
          const entry = stat[result.playerId];
          entry.points += result.points;
          entry.kills += tracksKills ? result.kills : 0;
          entry.firstBloods += tracksFirstBlood && result.firstBlood ? 1 : 0;
          entry.roundsPlayed++;
          const partner = partnerOf(tournament, result.playerId)?.id;
          // Quienes descansan juntos no se enfrentaron.
          if (!isBye(pod))
            entry.opponents.push(
              ...pod.playerIds.filter((id) => id !== result.playerId && id !== partner),
            );
          if (hasCompleteOutcomes) {
            const duration = podDuration(round, pod);
            if (result.outcome === 'win' && duration !== undefined) entry.winTimes.push(duration);
            if (result.outcome === 'win') entry.wins++;
            else if (result.outcome === 'loss') entry.losses++;
            else entry.draws++;
          }
        }
      }
  const partners = new Map(pairsOf(tournament).map(([player, partner]) => [player.id, partner]));
  const seconds = new Set([...partners.values()].map((partner) => partner.id));
  const units = tournament.players.filter((player) => !seconds.has(player.id));
  const rows = units.map((player) => {
    const { winTimes, ...totals } = stat[player.id];
    // La pareja comparte puntos y resultados; las kills y la primera sangre son de cada quien.
    const partner = partners.get(player.id);
    if (partner) {
      totals.kills += stat[partner.id].kills;
      totals.firstBloods += stat[partner.id].firstBloods;
    }
    return {
      player,
      ...(partner ? { partner } : {}),
      rank: 0,
      ...totals,
      averageWinTime: winTimes.length
        ? winTimes.reduce((sum, time) => sum + time, 0) / winTimes.length
        : undefined,
      winRate: 0,
      opponentStrength: 0,
    };
  });
  // Promedio de puntos de los rivales por cada rival enfrentado: no premia jugar más rondas
  // ni mesas más grandes.
  for (const row of rows)
    row.opponentStrength = row.opponents.length
      ? row.opponents.reduce((sum, id) => sum + (stat[id]?.points ?? 0), 0) / row.opponents.length
      : 0;
  for (const row of rows) {
    const decidedRounds = row.wins + row.losses + row.draws;
    row.winRate = decidedRounds ? ((row.wins + row.draws * 0.5) / decidedRounds) * 100 : 0;
  }
  const tieBreakers = activeTieBreakers(tournament);
  // En mesas libres cada quien juega las que quiera: solo cuentan los puntos.
  const compare = (a: RankedValues, b: RankedValues) =>
    tournament.freeTables ? b.points - a.points : compareStandings(a, b, tieBreakers);
  rows.sort((a, b) => compare(a, b) || a.player.tieBreaker - b.player.tieBreaker);
  // Quien empata en todos los criterios comparte el puesto (1, 2, 2, 4).
  const ranked: Standing[] = [];
  rows.forEach((row, index) => {
    const previous = ranked[index - 1];
    ranked.push({
      ...row,
      rank: previous && compare(previous, row) === 0 ? previous.rank : index + 1,
    });
  });
  return ranked;
}

type RankedValues = Pick<
  Standing,
  | 'points'
  | 'wins'
  | 'draws'
  | 'losses'
  | 'winRate'
  | 'kills'
  | 'opponentStrength'
  | 'averageWinTime'
  | 'firstBloods'
>;

/** Segundos enteros, como se muestran. Quien no ganó ninguna mesa con tiempo queda de último. */
const winSeconds = ({ averageWinTime }: RankedValues) =>
  averageWinTime === undefined ? Number.MAX_SAFE_INTEGER : Math.floor(averageWinTime / 1000);

/** Cada criterio: negativo si `a` va antes que `b`. */
const tieBreakerOrder: Record<TieBreaker, (a: RankedValues, b: RankedValues) => number> = {
  kills: (a, b) => b.kills - a.kills,
  opponents: (a, b) => {
    const strength = b.opponentStrength - a.opponentStrength;
    return Math.abs(strength) < 1e-9 ? 0 : strength;
  },
  time: (a, b) => winSeconds(a) - winSeconds(b),
  firstBlood: (a, b) => b.firstBloods - a.firstBloods,
};

/**
 * Criterios de la clasificación, en orden: puntos, victorias, empates, menos derrotas, win rate y
 * los desempates que eligió el torneo. Devuelve 0 si empatan en todo. Las funciones de estadísticas
 * de Supabase replican este mismo orden con `event_internal.tie_key`.
 */
export function compareStandings(
  a: RankedValues,
  b: RankedValues,
  tieBreakers: readonly TieBreaker[] = DEFAULT_TIE_BREAKERS,
) {
  return (
    b.points - a.points ||
    b.wins - a.wins ||
    b.draws - a.draws ||
    a.losses - b.losses ||
    b.winRate - a.winRate ||
    tieBreakers.reduce((order, item) => order || tieBreakerOrder[item](a, b), 0)
  );
}
