import { podDuration } from '@/domain/timing';
import type { Player, Tournament } from '@/domain/types';
import {
  countWinMethods,
  enabledWinMethods,
  type WinMethod,
  type WinMethodCount,
} from '@/domain/winMethods';
import { MAX_RECORD_HOLDERS } from '@/domain/statisticsRecords';

/** "Así se ganó el torneo": victorias por forma, especialistas, la vía más rápida y rarezas. */
export interface WinMethodStatistics {
  /** Victorias con forma anotada en rondas terminadas. */
  total: number;
  methods: WinMethodCount[];
  /** Quien más ganó con una misma forma (2 o más, y como mucho dos personas). */
  specialists: Array<{ player: Player; method: WinMethod }>;
  specialistValue: number;
  /** Forma con menor tiempo promedio; solo si hay al menos dos formas con tiempo. */
  fastest?: { method: WinMethod; averageSeconds: number };
  /** Formas que se vieron una sola vez (con al menos 3 victorias anotadas; como mucho 2). */
  rare: Array<{ method: WinMethod; players: Player[]; roundNumber: number; tableNumber: number }>;
}

const MIN_SPECIALIST_WINS = 2;

const MIN_WINS_FOR_RARITIES = 3;

/** Más rarezas que esto ya no son raras: se muestran las primeras. */
const MAX_RARITIES = 2;

export function winMethodStatistics(tournament: Tournament): WinMethodStatistics {
  const empty: WinMethodStatistics = {
    total: 0,
    methods: [],
    specialists: [],
    specialistValue: 0,
    rare: [],
  };
  if (!tournament.tracksWinMethod) return empty;
  const enabled = enabledWinMethods(tournament.winMethods);
  const playersById = new Map(tournament.players.map((player) => [player.id, player]));
  const wins = tournament.rounds
    .filter((round) => round.status === 'completada')
    .flatMap((round) =>
      round.pods.flatMap((pod) => {
        const duration = podDuration(round, pod);
        return (pod.results ?? []).flatMap((result) => {
          const player = playersById.get(result.playerId);
          return result.outcome === 'win' &&
            result.winMethod &&
            enabled.includes(result.winMethod) &&
            player
            ? [
                {
                  method: result.winMethod,
                  player,
                  seconds: duration === undefined ? undefined : Math.round(duration / 1000),
                  roundNumber: round.number,
                  tableNumber: pod.number,
                },
              ]
            : [];
        });
      }),
    );
  if (!wins.length) return empty;

  // Una pareja gana una sola vez: por mesa cuenta la forma, no cada ganador.
  const tableWins = [
    ...new Map(
      wins.map((win) => [`${win.roundNumber}|${win.tableNumber}|${win.method}`, win]),
    ).values(),
  ];
  const methods = countWinMethods(tableWins);
  const byPlayerMethod = new Map<string, { player: Player; method: WinMethod; wins: number }>();
  for (const win of wins) {
    const key = `${win.player.id}|${win.method}`;
    const entry = byPlayerMethod.get(key) ?? { player: win.player, method: win.method, wins: 0 };
    entry.wins += 1;
    byPlayerMethod.set(key, entry);
  }
  const specialistValue = Math.max(...[...byPlayerMethod.values()].map((entry) => entry.wins));
  const specialists = [...byPlayerMethod.values()].filter(
    (entry) => entry.wins === specialistValue,
  );
  const timed = methods.filter((count) => count.averageSeconds !== undefined);
  const fastest =
    timed.length >= 2
      ? timed.reduce((best, count) => (count.averageSeconds! < best.averageSeconds! ? count : best))
      : undefined;

  return {
    total: tableWins.length,
    methods,
    ...(specialistValue >= MIN_SPECIALIST_WINS && specialists.length <= MAX_RECORD_HOLDERS
      ? {
          specialists: specialists.map(({ player, method }) => ({ player, method })),
          specialistValue,
        }
      : { specialists: [], specialistValue: 0 }),
    fastest: fastest && { method: fastest.method, averageSeconds: fastest.averageSeconds! },
    rare:
      tableWins.length >= MIN_WINS_FOR_RARITIES && methods.length > 1
        ? methods
            .filter((count) => count.wins === 1)
            .map((count) => {
              const winners = wins.filter((entry) => entry.method === count.method);
              const [win] = winners;
              return {
                method: win.method,
                players: winners.map((entry) => entry.player),
                roundNumber: win.roundNumber,
                tableNumber: win.tableNumber,
              };
            })
            .slice(0, MAX_RARITIES)
        : [],
  };
}
