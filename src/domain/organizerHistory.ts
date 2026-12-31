import { eventStandings } from '@/domain/eventStandings';
import { eventStatus, type EventSeries } from '@/domain/events';
import { standingPlayers } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import { finishedAt } from '@/domain/tournamentDates';
import type { Player, Standing, Tournament } from '@/domain/types';

/** Un torneo o un evento que ya terminó, para el historial de quien lo organizó. */
export type HostedEntry = {
  kind: 'torneos' | 'eventos';
  id: string;
  name: string;
  format: string;
  /** Cuándo terminó; un evento, cuando terminó su última fecha jugada. */
  finishedAt: string;
  players: number;
  /** Fechas jugadas; solo en un evento. */
  dates?: number;
  /** Más de uno si empataron en el primer lugar; ninguno si no se jugó. */
  champions: Player[];
};

const championsOf = (rows: Standing[]) =>
  rows.filter((row) => row.rank === 1 && row.roundsPlayed > 0).flatMap(standingPlayers);

/** Lo que ya terminó, primero lo más reciente. */
export function organizerHistory(tournaments: Tournament[], events: EventSeries[]): HostedEntry[] {
  const finished = tournaments
    .filter((tournament) => tournament.status === 'finalizado')
    .map((tournament) => ({
      kind: 'torneos' as const,
      id: tournament.id,
      name: tournament.name,
      format: tournament.format,
      finishedAt: finishedAt(tournament),
      players: tournament.players.length,
      champions: championsOf(standings(tournament)),
    }));
  const ended = events
    .filter((event) => eventStatus(event) === 'ended')
    .map((event) => {
      const { rows, played } = eventStandings(
        tournaments.filter((tournament) => tournament.eventId === event.id),
        event.tieBreakers,
      );
      return {
        kind: 'eventos' as const,
        id: event.id,
        name: event.name,
        format: event.format,
        finishedAt: played.map(finishedAt).sort().at(-1) ?? event.endsOn ?? event.startsOn,
        players: rows.length,
        dates: played.length,
        champions: championsOf(rows),
      };
    });
  return [...ended, ...finished].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
}
