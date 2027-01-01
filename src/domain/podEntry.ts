import { playedPods } from '@/domain/pairs';
import type { Pod, ResultOutcome, Tournament } from '@/domain/types';

/** Lo que el organizador escribió para un jugador de la mesa, antes de guardarlo. */
export type PodEntryDraft = {
  outcome?: ResultOutcome;
  points: string;
  kills: string;
  /** Los puntos siguen al resultado (`lastOutcomePoints`) hasta que se escriben a mano. */
  autoPoints?: boolean;
};

/** Puntos por resultado. */
export type OutcomePoints = Partial<Record<ResultOutcome, number>>;

/** Qué campo de un jugador está mal; coincide con las claves de `app.tournament.entryErrors`. */
export type PodEntryErrors = {
  outcome?: 'outcomeRequired';
  points?: 'pointsInvalid';
  kills?: 'killsInvalid';
};

const wholeNumber = (value: string) => /^\d+$/.test(value.trim());

/** Kills posibles en una mesa: como mucho, eliminar a todos los demás. */
export const maxKills = (players: number) => Math.max(0, players - 1);

/**
 * Valida cada jugador de la mesa para mostrar el error junto a su campo. Las mismas reglas que
 * `podSaveError`, pero campo por campo.
 */
export function podEntryErrors(
  entries: Record<string, PodEntryDraft>,
  playerIds: string[],
  tracksKills: boolean,
): Record<string, PodEntryErrors> {
  const errors: Record<string, PodEntryErrors> = {};
  for (const playerId of playerIds) {
    const entry = entries[playerId];
    const playerErrors: PodEntryErrors = {};
    if (!entry?.outcome) playerErrors.outcome = 'outcomeRequired';
    if (!entry || !wholeNumber(entry.points)) playerErrors.points = 'pointsInvalid';
    if (
      tracksKills &&
      (!entry || !wholeNumber(entry.kills) || Number(entry.kills) > maxKills(playerIds.length))
    )
      playerErrors.kills = 'killsInvalid';
    if (Object.keys(playerErrors).length) errors[playerId] = playerErrors;
  }
  return errors;
}

/** Quien no ganó pierde cuando ya están todos los ganadores; si falta alguno, sigue sin resultado. */
const restOutcome = (winners: number, counts: number[]) =>
  counts.includes(winners) ? ('loss' as const) : undefined;

/**
 * "¿Quién ganó?": tocar a un jugador lo suma a los ganadores, y tocarlo otra vez lo quita. `counts`
 * son las cantidades de ganadores posibles (`winnerCounts`): con una de ellas, el resto pierde. Si
 * ya no cabe otro ganador, tocar a alguien más empieza de nuevo con esa persona.
 */
export function toggleWinner(
  playerIds: string[],
  outcomes: Record<string, ResultOutcome | undefined>,
  playerId: string,
  counts = [1],
): Record<string, ResultOutcome | undefined> {
  const current = playerIds.filter((id) => outcomes[id] === 'win');
  const winners = current.includes(playerId)
    ? current.filter((id) => id !== playerId)
    : [...(current.length < Math.max(...counts) ? current : []), playerId];
  const rest = restOutcome(winners.length, counts);
  return Object.fromEntries(playerIds.map((id) => [id, winners.includes(id) ? 'win' : rest]));
}

const OUTCOMES = ['win', 'loss', 'draw'] as const;

/**
 * Los puntos que se dieron por cada resultado en la última mesa guardada que lo tuvo, para no
 * escribir lo mismo mesa por mesa. Si ahí no recibieron todos lo mismo, no se copia ninguno: la app
 * no conoce la regla de puntos del torneo.
 */
export function lastOutcomePoints(pods: Pod[]): OutcomePoints {
  const saved = pods
    .filter((pod) => pod.finishedAt && pod.results?.length)
    .sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!));
  const points: OutcomePoints = {};
  for (const outcome of OUTCOMES) {
    const given = saved
      .map((pod) => pod.results!.filter((result) => result.outcome === outcome))
      .find((results) => results.length > 0)
      ?.map((result) => result.points);
    if (given && new Set(given).size === 1) points[outcome] = given[0];
  }
  return points;
}

const podsOf = (tournament: Tournament) =>
  tournament.rounds.flatMap((round) => playedPods(round.pods));
const lastSavedAt = (tournament: Tournament) =>
  podsOf(tournament)
    .filter((pod) => pod.results?.length)
    .reduce((last, pod) => (pod.finishedAt && pod.finishedAt > last ? pod.finishedAt : last), '');

/**
 * Los puntos que propone una mesa: los de este torneo y, para el resultado que aquí todavía no se
 * dio, los del último torneo de la misma cuenta. Si este ya usa otros puntos, no se mezclan.
 */
export function suggestedOutcomePoints(
  tournament: Tournament,
  tournaments: Tournament[],
): OutcomePoints {
  const pods = podsOf(tournament);
  const own = lastOutcomePoints(pods);
  const previous = tournaments
    .filter((item) => item.ownerId === tournament.ownerId && item.id !== tournament.id)
    .map((item) => ({ item, savedAt: lastSavedAt(item) }))
    .filter(({ savedAt }) => savedAt)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0]?.item;
  if (!previous) return own;
  const before = lastOutcomePoints(podsOf(previous));
  const given = new Set(
    pods
      .filter((pod) => pod.finishedAt)
      .flatMap((pod) => pod.results?.map((result) => result.outcome) ?? []),
  );
  if (OUTCOMES.some((outcome) => given.has(outcome) && own[outcome] !== before[outcome]))
    return own;
  return { ...before, ...own };
}

/** Empate de toda la mesa. */
export const drawOutcomes = (playerIds: string[]): Record<string, ResultOutcome> =>
  Object.fromEntries(playerIds.map((playerId) => [playerId, 'draw']));

/**
 * Qué respuesta a "¿Quién ganó?" describe los resultados elegidos, si alguna lo hace: el empate o
 * los ganadores (si aún falta alguno, con el resto sin resultado).
 */
export function quickResult(
  playerIds: string[],
  outcomes: Record<string, ResultOutcome | undefined>,
  counts = [1],
): string[] | 'draw' | undefined {
  if (playerIds.length && playerIds.every((playerId) => outcomes[playerId] === 'draw'))
    return 'draw';
  const winners = playerIds.filter((playerId) => outcomes[playerId] === 'win');
  if (!winners.length || winners.length > Math.max(...counts)) return undefined;
  const rest = restOutcome(winners.length, counts);
  return playerIds.every((id) => winners.includes(id) || outcomes[id] === rest)
    ? winners
    : undefined;
}
