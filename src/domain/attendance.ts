import { playerIdentity } from '@/domain/organizerStatistics';
import type { Tournament } from '@/domain/types';

export interface AttendanceDate {
  tournament: Tournament;
  /** Personas que se sentaron en alguna mesa de una ronda terminada. */
  players: number;
  /** Cuántas no habían jugado ninguno de los torneos anteriores; sin valor en el primero. */
  newcomers?: number;
}

export interface Attendance {
  /** Del más antiguo al más reciente. */
  dates: AttendanceDate[];
  average: number;
  /** Personas distintas que jugaron. */
  players: number;
  /** Personas que jugaron dos torneos o más. */
  returning: number;
}

/** Quiénes jugaron cada torneo finalizado. Inscribirse y no sentarse en una mesa no cuenta. */
export function attendance(tournaments: Tournament[]): Attendance {
  const visits = new Map<string, number>();
  const dates = tournaments
    .filter((tournament) => tournament.status === 'finalizado')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .flatMap((tournament): AttendanceDate[] => {
      const seated = new Set(
        tournament.rounds
          .filter((round) => round.status === 'completada')
          .flatMap((round) => round.pods.flatMap((pod) => pod.playerIds)),
      );
      const present = new Set(
        tournament.players.filter((player) => seated.has(player.id)).map(playerIdentity),
      );
      if (present.size === 0) return [];
      const first = visits.size === 0;
      const newcomers = [...present].filter((key) => !visits.has(key)).length;
      for (const key of present) visits.set(key, (visits.get(key) ?? 0) + 1);
      return [{ tournament, players: present.size, newcomers: first ? undefined : newcomers }];
    });
  return {
    dates,
    average: dates.length ? dates.reduce((sum, date) => sum + date.players, 0) / dates.length : 0,
    players: visits.size,
    returning: [...visits.values()].filter((count) => count > 1).length,
  };
}
