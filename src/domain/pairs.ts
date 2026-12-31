import { seatGroups } from '@/domain/pairing';
import { shuffled } from '@/domain/seededRandom';
import { TableSizeError } from '@/domain/tableSizes';
import {
  isInRound,
  type Player,
  type Pod,
  type Result,
  type Round,
  type Standing,
  type Tournament,
} from '@/domain/types';

/**
 * Parejas fijas de Dual Commander: dos personas juegan juntas todo el torneo y comparten sus puntos.
 * Se reconocen por tener el mismo `pairId`. Cada mesa es de dos parejas y, si sobra una, descansa:
 * por dentro es una mesa de solo ellas dos que cuenta como victoria. Ver
 * docs/decisions/0025-parejas-fijas.md.
 */

/** El único formato que se juega en parejas. */
export const PAIRS_FORMAT = 'Dual Commander';

export type Pair = [Player, Player];
type Pairs = Pick<Tournament, 'fixedPairs' | 'players'>;

const byArrival = (a: Player, b: Player) =>
  a.tieBreaker - b.tieBreaker || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function partnerOf({ fixedPairs, players }: Pairs, playerId: string): Player | undefined {
  const pairId = fixedPairs && players.find((player) => player.id === playerId)?.pairId;
  return pairId
    ? players.find((player) => player.pairId === pairId && player.id !== playerId)
    : undefined;
}

/** Las parejas completas, en el orden en que se inscribieron; también las que ya se retiraron. */
export function pairsOf(tournament: Pairs): Pair[] {
  const seen = new Set<string>();
  return [...tournament.players].sort(byArrival).flatMap((player) => {
    const partner = seen.has(player.id) ? undefined : partnerOf(tournament, player.id);
    if (!partner) return [];
    seen.add(partner.id);
    return [[player, partner] as Pair];
  });
}

export const isActivePair = (pair: Pair) => pair.every((player) => player.active);

/** Quienes siguen en el torneo y no tienen con quién jugar. */
export const unpairedPlayers = (tournament: Pairs) =>
  tournament.players
    .filter((player) => player.active && !partnerOf(tournament, player.id)?.active)
    .sort(byArrival);

/** Con una mesa jugada (o repartida) los puntos ya son de los dos: solo se pueden retirar juntos. */
export const canSeparate = (tournament: Tournament, playerId: string) =>
  !isInRound(tournament, playerId);

/** Una pareja que descansa ocupa sola su «mesa». */
export const isBye = ({ fixedPairs }: Pick<Tournament, 'fixedPairs'>, pod: Pod) =>
  fixedPairs === true && pod.playerIds.length === 2;

/** Las mesas donde se juega, sin la pareja que descansa. */
export const playedPods = (tournament: Pick<Tournament, 'fixedPairs'>, pods: Pod[]) =>
  pods.filter((pod) => !isBye(tournament, pod));

/** Quienes descansan en una ronda. */
export const restingPlayers = (tournament: Pairs, round: Pick<Round, 'pods'>): Player[] =>
  round.pods
    .filter((pod) => isBye(tournament, pod))
    .flatMap((pod) =>
      pod.playerIds.flatMap((id) => tournament.players.find((player) => player.id === id) ?? []),
    );

/** Los dos lados de una mesa; sin parejas fijas, nada. */
export function podSides(tournament: Pairs, pod: Pod): string[][] | undefined {
  if (!tournament.fixedPairs) return undefined;
  const sides = seatTogether(tournament, pod.playerIds);
  return sides.length === 4 ? [sides.slice(0, 2), sides.slice(2)] : undefined;
}

/** Los mismos asientos, con cada quien junto a su pareja. */
function seatTogether(tournament: Pairs, playerIds: string[]): string[] {
  const seated = new Set(playerIds);
  const pairs = pairsOf(tournament).filter(([a, b]) => seated.has(a.id) && seated.has(b.id));
  const together = pairs.flatMap((pair) => pair.map((player) => player.id));
  return [...together, ...playerIds.filter((id) => !together.includes(id))];
}

/** La base no guarda el orden de los asientos: al leer un torneo, cada pareja queda junta. */
export function withPartnersTogether(tournament: Tournament): Tournament {
  if (!tournament.fixedPairs) return tournament;
  return {
    ...tournament,
    rounds: tournament.rounds.map((round) => ({
      ...round,
      pods: round.pods.map((pod) => ({
        ...pod,
        playerIds: seatTogether(tournament, pod.playerIds),
      })),
    })),
  };
}

/** Las dos personas de un puesto de la clasificación, o una si no hay parejas. */
export const standingPlayers = ({ player, partner }: Pick<Standing, 'player' | 'partner'>) =>
  partner ? [player, partner] : [player];

/** El puesto de cada persona: el de su pareja, si tiene. */
export const ranksByPlayer = (rows: Standing[]): Record<string, number> =>
  Object.fromEntries(rows.flatMap((row) => standingPlayers(row).map(({ id }) => [id, row.rank])));

/** Por qué no se puede armar la ronda; coincide con las claves de `app.pairs.errors`. */
export type PairRoundError = 'unpaired' | 'minimum';

export function pairRoundError(tournament: Pairs): PairRoundError | undefined {
  if (pairsOf(tournament).filter(isActivePair).length < 2) return 'minimum';
  return unpairedPlayers(tournament).length ? 'unpaired' : undefined;
}

/**
 * Las mesas de una ronda: pareja contra pareja, con puntos parecidos y sin repetir rivales. Si sobra
 * una, va de última y descansa: la que menos haya descansado y, entre esas, la de menos puntos.
 */
export function makePairTables(
  tournament: Tournament,
  points: Record<string, number>,
  seed: number,
): string[][] {
  // Para emparejar, cada pareja es una sola: la representa la primera de las dos.
  const everyPair = pairsOf(tournament);
  const unitOf = new Map(everyPair.flatMap(([a, b]) => [[a.id, a.id] as const, [b.id, a.id]]));
  const partner = new Map(everyPair.map(([a, b]) => [a.id, b.id]));
  const pointsOf = (unit: string) => points[unit] ?? 0;
  let units = everyPair.filter(isActivePair).map(([player]) => player.id);
  const pods = tournament.rounds.flatMap((round) => round.pods);
  let resting: string | undefined;
  if (units.length % 2) {
    const byes = (unit: string) =>
      pods.filter((pod) => isBye(tournament, pod) && pod.playerIds.includes(unit)).length;
    [resting] = shuffled(units, seed).sort(
      (a, b) => byes(a) - byes(b) || pointsOf(a) - pointsOf(b),
    );
    units = units.filter((unit) => unit !== resting);
  }
  if (units.length / 2 > tournament.maxTables) throw new TableSizeError('tooFewTables');
  const previous = playedPods(tournament, pods).map((pod) => [
    ...new Set(pod.playerIds.map((id) => unitOf.get(id) ?? id)),
  ]);
  const tables = seatGroups(units, previous, points, seed, Array(units.length / 2).fill(2));
  return [...tables, ...(resting ? [[resting]] : [])].map((table) =>
    table.flatMap((unit) => [unit, partner.get(unit)!]),
  );
}

/** La pareja de `first` y la de `second` se cambian de mesa. Dice si se pudo. */
export function swapPairs(tournament: Pairs, round: Round, first: string, second: string) {
  const sideOf = (playerId: string) => {
    const pod = round.pods.find((item) => item.playerIds.includes(playerId));
    const partner = partnerOf(tournament, playerId);
    return pod && partner && pod.playerIds.includes(partner.id)
      ? { pod, ids: [playerId, partner.id] }
      : undefined;
  };
  const a = sideOf(first);
  const b = sideOf(second);
  if (round.status !== 'borrador' || !a || !b || a.pod === b.pod) return false;
  const replace = (pod: Pod, leaving: string[], arriving: string[]) => {
    const at = Math.min(...leaving.map((id) => pod.playerIds.indexOf(id)));
    const rest = pod.playerIds.filter((id) => !leaving.includes(id));
    pod.playerIds = [...rest.slice(0, at), ...arriving, ...rest.slice(at)];
  };
  replace(a.pod, a.ids, b.ids);
  replace(b.pod, b.ids, a.ids);
  return true;
}

/**
 * Lo que vale una victoria, para quien descansa: los puntos de quienes ganaron en esta ronda o, si
 * nadie ganó, en la anterior más cercana. La base usa la misma regla al cerrar sola una ronda
 * (`complete_expired_rounds`).
 */
export function byePoints(tournament: Tournament, round: Round): number {
  const best = (results: Result[]) => Math.max(...results.map((result) => result.points));
  const resultsOf = (item: Round) =>
    playedPods(tournament, item.pods).flatMap((pod) => pod.results ?? []);
  const wins = tournament.rounds
    .filter((item) => item.number <= round.number)
    .sort((a, b) => b.number - a.number)
    .map((item) => resultsOf(item).filter((result) => result.outcome === 'win'))
    .find((results) => results.length);
  if (wins) return best(wins);
  const drawn = resultsOf(round);
  return drawn.length ? Math.max(1, best(drawn)) : 1;
}

/** Las mesas de quienes descansan, con su victoria ya anotada. */
export const restedPods = (tournament: Tournament, round: Round): Pod[] =>
  round.pods
    .filter((pod) => isBye(tournament, pod))
    .map((pod) => ({
      ...pod,
      results: pod.playerIds.map((playerId) => ({
        playerId,
        points: byePoints(tournament, round),
        kills: 0,
        firstBlood: false,
        outcome: 'win' as const,
      })),
    }));

/** Parejas al azar entre quienes no tienen; si son impares, alguien queda esperando. */
export function randomPairs(tournament: Pairs, seed: number): [string, string][] {
  const ids = shuffled(
    unpairedPlayers(tournament).map((player) => player.id),
    seed,
  );
  return Array.from({ length: Math.floor(ids.length / 2) }, (_, index) => [
    ids[index * 2],
    ids[index * 2 + 1],
  ]);
}

/** «Jocsan + Valeska» son una pareja; sin el +, una sola persona. */
export const pairLineNames = (line: string) =>
  line
    .split('+')
    .map((name) => name.trim())
    .filter(Boolean);

/**
 * El resultado que envió la mesa, con lo mismo para las dos personas de cada pareja. Si a una le
 * pusieron victoria y a la otra derrota no se adivina: queda sin resultado para que lo diga quien
 * organiza.
 */
export function matchPartners(results: Result[], sides: string[][]): Result[] {
  return results.map((result) => {
    const side = sides.find((ids) => ids.includes(result.playerId)) ?? [result.playerId];
    const shared = results.filter((item) => side.includes(item.playerId));
    const agree = shared.every((item) => item.outcome === result.outcome);
    return {
      ...result,
      points: Math.max(...shared.map((item) => item.points)),
      outcome: agree ? result.outcome : undefined,
    };
  });
}
