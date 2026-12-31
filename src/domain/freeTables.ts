import { pairsMode, partnerOf } from '@/domain/pairs';
import type { Player, Round, Tournament } from '@/domain/types';

/**
 * Mesas libres: el torneo no tiene rondas, cada mesa empieza y termina por su cuenta. Por dentro,
 * cada mesa es una ronda propia con un solo pod; `pod.number` es la mesa donde se sientan. Ver
 * docs/decisions/0024-mesas-libres.md.
 */

/** Lo que valen las rondas planificadas, que aquí no se usan. Lo exige la base. */
export const FREE_TABLES_ROUNDS = 1000;

export const TABLE_SIZES = [3, 4, 5] as const;

/**
 * Cuántos equipos (ver `freeTeams`) puede llevar una mesa. Dual Commander no deja elegir: son dos
 * parejas fijas, o cuatro personas si las parejas cambian.
 */
export function teamOptions(tournament: Pick<Tournament, 'format' | 'fixedPairs'>) {
  const mode = pairsMode(tournament);
  return mode === 'fixed' ? [2] : mode ? [4] : [...TABLE_SIZES];
}

const seated = (round: Round) => round.pods[0]?.playerIds ?? [];
const endOf = (round: Round) => Date.parse(round.endedAt ?? round.pods[0]?.finishedAt ?? '') || 0;

/** Las que se están jugando, por número de mesa. */
export const playingTables = (tournament: Pick<Tournament, 'rounds'>) =>
  tournament.rounds
    .filter((round) => round.status === 'activa' && round.pods.length > 0)
    .sort((a, b) => a.pods[0].number - b.pods[0].number);

/** Las que ya terminaron, de la más reciente a la más antigua. */
export const finishedTables = (tournament: Pick<Tournament, 'rounds'>) =>
  tournament.rounds
    .filter((round) => round.status === 'completada' && round.pods.length > 0)
    .sort((a, b) => endOf(b) - endOf(a) || b.number - a.number);

export type FreePlayer = {
  player: Player;
  /** Cuándo terminó su última mesa; sin definir si aún no juega ninguna. */
  since?: number;
  /** Mesas que ha terminado. */
  tables: number;
};

/** Quienes pueden sentarse ahora, primero quien lleva más rato esperando. */
export function freePlayers(tournament: Tournament): FreePlayer[] {
  const busy = new Set(playingTables(tournament).flatMap(seated));
  const finished = finishedTables(tournament);
  return tournament.players
    .filter((player) => player.active && !busy.has(player.id))
    .map((player) => {
      const mine = finished.filter((round) => seated(round).includes(player.id));
      return { player, since: mine.length ? endOf(mine[0]) : undefined, tables: mine.length };
    })
    .sort((a, b) => (a.since ?? 0) - (b.since ?? 0) || a.player.tieBreaker - b.player.tieBreaker);
}

/** Quien se sienta como uno solo: una persona o, con parejas fijas, las dos que juegan juntas. */
export type FreeTeam = Omit<FreePlayer, 'player'> & {
  /** El de la primera persona, que representa a las dos. */
  id: string;
  players: Player[];
};

/** Lo mismo que `freePlayers`, por equipo. Quien no tiene pareja, o la tiene retirada, no sale. */
export function freeTeams(tournament: Tournament): FreeTeam[] {
  const free = freePlayers(tournament);
  if (!tournament.fixedPairs)
    return free.map(({ player, ...rest }) => ({ id: player.id, players: [player], ...rest }));
  const seen = new Set<string>();
  return free.flatMap(({ player, ...rest }) => {
    const partner = partnerOf(tournament, player.id);
    if (!partner || seen.has(player.id) || !free.some((item) => item.player.id === partner.id))
      return [];
    seen.add(partner.id);
    return [{ id: player.id, players: [player, partner], ...rest }];
  });
}

/** Si hay gente libre para otra mesa. */
export const canArmTable = (tournament: Tournament) =>
  tournament.status !== 'finalizado' && freeTeams(tournament).length >= teamOptions(tournament)[0];

/** Cuántos lleva una mesa normal: cuatro personas (tres si no alcanza) o dos parejas. */
export function usualTeams(tournament: Tournament) {
  const [fewest] = teamOptions(tournament);
  return fewest === 3 && freeTeams(tournament).length >= 4 ? 4 : fewest;
}

/** Las personas de esos equipos, cada quien junto a su pareja. */
export const seatTeams = (tournament: Tournament, teamIds: string[]) =>
  teamIds.flatMap((id) => {
    const partner = partnerOf(tournament, id);
    return partner ? [id, partner.id] : [id];
  });

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Con quiénes de `others` ya compartió mesa. */
export const alreadyMet = (tournament: Tournament, playerId: string, others: string[]) =>
  others.filter(
    (other) =>
      other !== playerId &&
      tournament.rounds.some(
        (round) => seated(round).includes(playerId) && seated(round).includes(other),
      ),
  );

/** Entre cuántos de los que más esperan se busca: con más, probar cada grupo sería lento. */
const POOL = 12;

/**
 * Mesas que se pueden armar, de mejor a peor, con los `id` de `freeTeams`. Siempre está quien más espera; los demás son quienes
 * menos se han cruzado y, entre esos, quienes más esperan.
 */
export function suggestTables(tournament: Tournament, size: number): string[][] {
  const ids = freeTeams(tournament)
    .slice(0, POOL)
    .map((team) => team.id);
  if (ids.length < size) return [];
  const met = new Map<string, number>();
  for (const round of tournament.rounds) {
    const players = seated(round);
    players.forEach((player, index) => {
      for (const other of players.slice(index + 1))
        met.set(pairKey(player, other), (met.get(pairKey(player, other)) ?? 0) + 1);
    });
  }
  const groups: { ids: string[]; repeated: number; order: number }[] = [];
  const add = (group: string[], from: number, repeated: number, order: number) => {
    if (group.length === size) {
      groups.push({ ids: group, repeated, order });
      return;
    }
    for (let index = from; index < ids.length; index++)
      add(
        [...group, ids[index]],
        index + 1,
        repeated + group.reduce((sum, id) => sum + (met.get(pairKey(id, ids[index])) ?? 0), 0),
        order + index,
      );
  };
  add([ids[0]], 1, 0, 0);
  return groups
    .sort((a, b) => a.repeated - b.repeated || a.order - b.order)
    .map((group) => group.ids);
}

/** La mesa donde se sientan: la de número más bajo que esté desocupada. */
export function nextTableNumber(tournament: Tournament) {
  const used = new Set(playingTables(tournament).map((round) => round.pods[0].number));
  let number = 1;
  while (used.has(number)) number++;
  return number;
}

/** Por qué no se puede armar una mesa; coincide con las claves de `app.freeTables.errors`. */
export type ArmTableError = 'finished' | 'size' | 'pairs' | 'four' | 'busy';

export function armTableError(
  tournament: Tournament,
  playerIds: string[],
): ArmTableError | undefined {
  if (tournament.status === 'finalizado') return 'finished';
  if (
    new Set(playerIds).size !== playerIds.length ||
    !TABLE_SIZES.some((n) => n === playerIds.length)
  )
    return 'size';
  if (
    tournament.fixedPairs &&
    (playerIds.length !== 4 ||
      !playerIds.every((id) => playerIds.includes(partnerOf(tournament, id)?.id ?? '')))
  )
    return 'pairs';
  if (pairsMode(tournament) && playerIds.length !== 4) return 'four';
  const free = new Set(freePlayers(tournament).map(({ player }) => player.id));
  return playerIds.every((id) => free.has(id)) ? undefined : 'busy';
}
