import { standings } from '@/domain/scoring';
import type { TieBreaker } from '@/domain/tieBreakers';
import { eventStatus, type EventSeries } from '@/domain/events';
import type { Player, Standing, Tournament } from '@/domain/types';

/** Reutiliza el cálculo por mesa y los desempates del torneo. Para la fuerza de
 * rivales se usan sus puntos en toda la serie. Los ids de inscripción cambian
 * en cada jornada, por lo que se agrupan por cuenta, nunca por apodo. El orden de
 * desempate es el del evento; cada jornada conserva el suyo para decidir su ganador. */
export function eventStandings(editions: Tournament[], tieBreakers?: TieBreaker[]) {
  const played = editions
    .filter((t) => t.status === 'finalizado' && t.rounds.some((r) => r.status === 'completada'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const players = new Map<string, Player>();
  /** Puntos de cada cuenta en cada torneo; sin entrada, no jugó esa fecha. */
  const points = new Map<string, Map<string, number>>();
  const winners = new Map<string, Player[]>();
  const rounds = played.flatMap((tournament) => {
    const keys = new Map(tournament.players.map((p) => [p.id, p.profileId || p.id]));
    const key = (id: string) => keys.get(id) ?? id;
    const champions: Player[] = [];
    for (const row of standings(tournament)) {
      if (!row.roundsPlayed) continue;
      const id = key(row.player.id);
      players.set(id, { ...row.player, id, active: true, deck: undefined });
      points.set(id, (points.get(id) ?? new Map()).set(tournament.id, row.points));
      if (row.rank === 1) champions.push(row.player);
    }
    winners.set(tournament.id, champions);
    return tournament.rounds
      .filter((r) => r.status === 'completada')
      .map((r) => ({
        ...r,
        pods: r.pods.map((pod) => ({
          ...pod,
          playerIds: pod.playerIds.map(key),
          results: pod.results?.map((result) => ({
            ...result,
            playerId: key(result.playerId),
            kills: tournament.tracksKills === false ? 0 : result.kills,
            firstBlood: tournament.tracksFirstBlood && result.firstBlood,
          })),
        })),
      }));
  });
  const tracksKills = played.some((t) => t.tracksKills !== false);
  const tracksFirstBlood = played.some((t) => t.tracksFirstBlood);
  const rows = played.length
    ? standings({
        ...played[0],
        players: [...players.values()],
        rounds,
        tracksKills,
        tracksFirstBlood,
        tieBreakers,
      })
    : [];
  return { rows, points, winners, tracksKills, tracksFirstBlood, tieBreakers, played };
}

/** Puntos de una persona en una fecha: `undefined` si no se ha jugado y `null` si faltó. */
export type PointsCell = { value: number; won: boolean } | null | undefined;

/**
 * Tabla de puntos por fecha: la comparten la página del evento y la imagen para compartir. Con una
 * meta de torneos incluye también las fechas que faltan.
 */
export function pointsGrid(
  { rows, points, played, winners }: ReturnType<typeof eventStandings>,
  target: number | null,
) {
  const numbered = new Map(
    played.map((tournament, index) => [tournament.eventNumber ?? index + 1, tournament]),
  );
  const last = Math.max(target ?? 0, ...numbered.keys());
  const dates = Array.from({ length: last }, (_, index) => index + 1)
    .filter((number) => target || numbered.has(number))
    .map((number) => ({ number, tournament: numbered.get(number) }));
  return {
    dates,
    rows: rows.map(({ player, points: total }) => ({
      player,
      total,
      cells: dates.map(({ tournament }): PointsCell => {
        if (!tournament) return undefined;
        const value = points.get(player.id)?.get(tournament.id);
        if (value === undefined) return null;
        const champions = winners.get(tournament.id) ?? [];
        return { value, won: champions.some((w) => (w.profileId || w.id) === player.id) };
      }),
    })),
  };
}

/** Evento en el que participa una cuenta, con sus torneos finalizados. */
export type PlayerEventSource = Pick<
  EventSeries,
  'id' | 'name' | 'format' | 'status' | 'endsOn' | 'timeZone' | 'target'
> & {
  /** Identificador de la cuenta en los torneos de este evento. */
  me: string;
  tournaments: Tournament[];
  tieBreakers?: TieBreaker[];
};

export type PlayerEvent = Pick<PlayerEventSource, 'id' | 'name' | 'format'> & {
  ended: boolean;
  standing: Standing;
  playerCount: number;
  /** Fechas ya jugadas del evento y, de ellas, el número de las que jugó la cuenta. */
  dates: number;
  attended: number[];
};

/** Puesto, puntos y fechas de una cuenta en cada evento; primero los que siguen en curso. */
export function playerEvents(sources: PlayerEventSource[]): PlayerEvent[] {
  return sources
    .flatMap(({ me, tournaments, tieBreakers, ...event }): PlayerEvent[] => {
      const { rows, points, played } = eventStandings(tournaments, tieBreakers);
      const standing = rows.find((row) => row.player.id === me);
      // Se inscribió, pero todavía no jugó ninguna mesa.
      if (!standing) return [];
      const mine = points.get(me);
      return [
        {
          id: event.id,
          name: event.name,
          format: event.format,
          ended: eventStatus({ ...event, completed: tournaments.length }) === 'ended',
          standing,
          playerCount: rows.length,
          dates: played.length,
          attended: played.flatMap((tournament, index) =>
            mine?.has(tournament.id) ? [tournament.eventNumber ?? index + 1] : [],
          ),
        },
      ];
    })
    .sort((a, b) => Number(a.ended) - Number(b.ended));
}
