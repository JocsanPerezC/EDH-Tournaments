import { standings } from '@/domain/scoring';
import type { Player, Tournament } from '@/domain/types';

/** Reutiliza el cálculo por mesa y los desempates del torneo. Para la fuerza de
 * rivales se usan sus puntos en toda la serie. Los ids de inscripción cambian
 * en cada jornada, por lo que se agrupan por cuenta, nunca por apodo. */
export function eventStandings(editions: Tournament[]) {
  const played = editions
    .filter((t) => t.status === 'finalizado' && t.rounds.some((r) => r.status === 'completada'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const players = new Map<string, Player>();
  const attendance = new Map<string, { played: number; titles: number }>();
  const winners = new Map<string, string[]>();
  const rounds = played.flatMap((tournament) => {
    const keys = new Map(tournament.players.map((p) => [p.id, p.profileId || p.id]));
    const key = (id: string) => keys.get(id) ?? id;
    const champions: string[] = [];
    for (const row of standings(tournament)) {
      if (!row.roundsPlayed) continue;
      const id = key(row.player.id);
      players.set(id, { ...row.player, id, active: true, deck: undefined });
      const stats = attendance.get(id) ?? { played: 0, titles: 0 };
      stats.played++;
      if (row.rank === 1) {
        stats.titles++;
        champions.push(row.player.name);
      }
      attendance.set(id, stats);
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
      })
    : [];
  return { rows, attendance, winners, tracksKills, tracksFirstBlood, played };
}
