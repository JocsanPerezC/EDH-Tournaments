import { shuffled } from '@/domain/seededRandom';
import { tableSizes } from '@/domain/tableSizes';
import type { Player, Round } from '@/domain/types';

/**
 * Emparejamiento suizo para mesas multijugador: cada mesa junta jugadores con puntos parecidos
 * y evita rivales repetidos. Repetir un rival pesa mucho más que cualquier diferencia de puntos
 * realista, así que solo se repite cuando no hay otra forma de sentar a todos.
 */
const REPEAT_WEIGHT = 10_000;
const ATTEMPTS = 60;
const MAX_SWAP_PASSES = 25;

const pairKey = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** Los asientos de cada mesa ya jugada. */
const seatsOf = (previous: Round[]) =>
  previous.flatMap((round) => round.pods.map((pod) => pod.playerIds));

function encountersFrom(previous: string[][]): Map<string, number> {
  const encounters = new Map<string, number>();
  for (const seats of previous)
    for (let i = 0; i < seats.length; i++)
      for (let j = i + 1; j < seats.length; j++) {
        const key = pairKey(seats[i], seats[j]);
        encounters.set(key, (encounters.get(key) ?? 0) + 1);
      }
  return encounters;
}

function groupCost(
  group: string[],
  encounters: Map<string, number>,
  points: Record<string, number>,
): number {
  let cost = 0;
  for (let i = 0; i < group.length; i++)
    for (let j = i + 1; j < group.length; j++)
      cost +=
        REPEAT_WEIGHT * (encounters.get(pairKey(group[i], group[j])) ?? 0) +
        Math.abs((points[group[i]] ?? 0) - (points[group[j]] ?? 0));
  return cost;
}

function costFromEncounters(
  groups: string[][],
  encounters: Map<string, number>,
  points: Record<string, number>,
): number {
  return groups.reduce((total, group) => total + groupCost(group, encounters, points), 0);
}

export function pairCost(
  groups: string[][],
  previous: Round[],
  points: Record<string, number>,
): number {
  return costFromEncounters(groups, encountersFrom(seatsOf(previous)), points);
}

/**
 * Mejora local: intercambia jugadores entre dos mesas mientras el costo baje. Recorre en orden
 * fijo, así que el resultado solo depende de la entrada.
 */
function improveBySwaps(
  start: string[][],
  encounters: Map<string, number>,
  points: Record<string, number>,
): { groups: string[][]; cost: number } {
  const groups = start.map((group) => [...group]);
  const costs = groups.map((group) => groupCost(group, encounters, points));
  for (let pass = 0; pass < MAX_SWAP_PASSES; pass++) {
    let improved = false;
    for (let a = 0; a < groups.length; a++)
      for (let b = a + 1; b < groups.length; b++)
        for (let i = 0; i < groups[a].length; i++)
          for (let j = 0; j < groups[b].length; j++) {
            [groups[a][i], groups[b][j]] = [groups[b][j], groups[a][i]];
            const nextA = groupCost(groups[a], encounters, points);
            const nextB = groupCost(groups[b], encounters, points);
            if (nextA + nextB < costs[a] + costs[b]) {
              costs[a] = nextA;
              costs[b] = nextB;
              improved = true;
            } else {
              [groups[a][i], groups[b][j]] = [groups[b][j], groups[a][i]];
            }
          }
    if (!improved) break;
  }
  return { groups, cost: costs.reduce((total, cost) => total + cost, 0) };
}

/**
 * Reparte a `ids` en grupos de los tamaños pedidos. Con todos en 0 puntos queda mezclado por la
 * semilla; si no, mandan los puntos y la semilla solo desempata. Con la misma entrada y semilla da
 * siempre lo mismo.
 */
export function seatGroups(
  ids: string[],
  /** Quiénes compartieron ya cada mesa. */
  previous: string[][],
  points: Record<string, number>,
  seed: number,
  sizes: number[],
): string[][] {
  const seat = (order: string[]) => {
    const groups: string[][] = [];
    let cursor = 0;
    for (const size of sizes) {
      groups.push(order.slice(cursor, cursor + size));
      cursor += size;
    }
    return groups;
  };
  // Clasificación con empates resueltos por la semilla (sort es estable).
  const ranked = shuffled(ids, seed).sort((a, b) => (points[b] ?? 0) - (points[a] ?? 0));
  const encounters = encountersFrom(previous);
  let best: string[][] = [];
  let bestCost = Infinity;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const order = attempt === 0 ? ranked : shuffled(ranked, seed + attempt);
    const { groups, cost } = improveBySwaps(seat(order), encounters, points);
    if (cost < bestCost) {
      best = groups;
      bestCost = cost;
    }
    if (bestCost === 0) break;
  }
  return best;
}

/** Arma las mesas de una ronda, de 3 a 5 personas. */
export const makePairings = (
  players: Player[],
  previous: Round[],
  points: Record<string, number>,
  seed: number,
  maxTables?: number,
): string[][] =>
  seatGroups(
    players.map((player) => player.id),
    seatsOf(previous),
    points,
    seed,
    tableSizes(players.length, maxTables),
  );
