import { knownFormat } from '@/domain/formats';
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
 * Dual Commander se juega dos contra dos: hace falta un número par de personas, cada mesa es de
 * cuatro y, si sobran dos, descansan. Por dentro el descanso es una mesa de solo ellas dos que
 * cuenta como victoria.
 *
 * Con parejas fijas, dos personas juegan juntas todo el torneo y comparten sus puntos: se reconocen
 * por tener el mismo `pairId`. Si no, el compañero cambia y los puntos son de cada quien. Ver
 * docs/decisions/0025-parejas-fijas.md.
 */

/** El único formato que se juega en parejas. */
export const PAIRS_FORMAT = 'Dual Commander';

/** `fixed`: la misma pareja siempre. `changing`: cambia en cada mesa. Sin definir: no es por parejas. */
export type PairsMode = 'fixed' | 'changing';
export const pairsMode = ({
  format,
  fixedPairs,
}: Pick<Tournament, 'format' | 'fixedPairs'>): PairsMode | undefined =>
  fixedPairs ? 'fixed' : knownFormat(format) === PAIRS_FORMAT ? 'changing' : undefined;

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

/** Las dos personas que descansan ocupan solas su «mesa»; una donde se juega es de tres o más. */
export const isBye = (pod: Pod) => pod.playerIds.length === 2;

/** Las mesas donde se juega, sin el descanso. */
export const playedPods = (pods: Pod[]) => pods.filter((pod) => !isBye(pod));

/** Quienes descansan en una ronda. */
export const restingPlayers = (
  tournament: Pick<Tournament, 'players'>,
  round: Pick<Round, 'pods'>,
): Player[] =>
  round.pods
    .filter((pod) => isBye(pod))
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
export type PairRoundError = 'unpaired' | 'minimum' | 'fewPlayers' | 'odd';

export function pairRoundError(
  tournament: Pairs & Pick<Tournament, 'format'>,
): PairRoundError | undefined {
  const mode = pairsMode(tournament);
  if (!mode) return undefined;
  if (mode === 'changing') {
    const active = tournament.players.filter((player) => player.active).length;
    return active < 4 ? 'fewPlayers' : active % 2 ? 'odd' : undefined;
  }
  if (pairsOf(tournament).filter(isActivePair).length < 2) return 'minimum';
  return unpairedPlayers(tournament).length ? 'unpaired' : undefined;
}

/**
 * Las mesas de una ronda, dos contra dos, con puntos parecidos y sin repetir rivales. Con parejas
 * fijas se reparten parejas completas; si cambian, personas. Quienes sobran van de último y
 * descansan: los que menos hayan descansado y, entre esos, los de menos puntos.
 */
export function makePairTables(
  tournament: Tournament,
  points: Record<string, number>,
  seed: number,
): string[][] {
  const fixed = tournament.fixedPairs === true;
  // Para emparejar, cada pareja fija es una sola: la representa la primera de las dos.
  const everyPair = pairsOf(tournament);
  const unitOf = new Map(everyPair.flatMap(([a, b]) => [[a.id, a.id] as const, [b.id, a.id]]));
  const partner = new Map(everyPair.map(([a, b]) => [a.id, b.id]));
  const perTable = fixed ? 2 : 4;
  const pointsOf = (unit: string) => points[unit] ?? 0;
  const units = fixed
    ? everyPair.filter(isActivePair).map(([player]) => player.id)
    : tournament.players.filter((player) => player.active).map((player) => player.id);
  const pods = tournament.rounds.flatMap((round) => round.pods);
  const byes = (unit: string) =>
    pods.filter((pod) => isBye(pod) && pod.playerIds.includes(unit)).length;
  const resting = shuffled(units, seed)
    .sort((a, b) => byes(a) - byes(b) || pointsOf(a) - pointsOf(b))
    .slice(0, units.length % perTable);
  const playing = units.filter((unit) => !resting.includes(unit));
  const tableCount = playing.length / perTable;
  if (tableCount > tournament.maxTables) throw new TableSizeError('tooFewTables');
  const previous = playedPods(pods).map((pod) => [
    ...new Set(pod.playerIds.map((id) => unitOf.get(id) ?? id)),
  ]);
  const tables = seatGroups(playing, previous, points, seed, Array(tableCount).fill(perTable));
  return [...tables, ...(resting.length ? [resting] : [])].map((table) =>
    table.flatMap((unit) => (partner.has(unit) ? [unit, partner.get(unit)!] : [unit])),
  );
}

/** `first` y `second` se cambian de mesa, con su pareja si es fija. Dice si se pudo. */
export function swapPairs(tournament: Pairs, round: Round, first: string, second: string) {
  const sideOf = (playerId: string) => {
    const pod = round.pods.find((item) => item.playerIds.includes(playerId));
    if (pod && !tournament.fixedPairs) return { pod, ids: [playerId] };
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
  const resultsOf = (item: Round) => playedPods(item.pods).flatMap((pod) => pod.results ?? []);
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
    .filter((pod) => isBye(pod))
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
