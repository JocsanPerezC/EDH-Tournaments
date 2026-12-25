import { describe, expect, it } from 'vitest';
import {
  editionName,
  eventStatus,
  localDate,
  newEventDraft,
  upcomingDates,
  type EventSeries,
} from '@/domain/events';
import { eventStandings } from '@/domain/eventStandings';
import type { Tournament } from '@/domain/types';

const now = new Date('2026-12-26T11:00:00Z');
function series(changes: Partial<EventSeries> = {}): EventSeries {
  return {
    ...newEventDraft(),
    id: 'series',
    name: 'Commander',
    startsOn: '2026-12-26',
    timeZone: 'America/Costa_Rica',
    weekdays: [6],
    exceptions: [],
    completed: 0,
    activeDates: [],
    ...changes,
  };
}
describe('Calendario de eventos', () => {
  it('respeta el día de la sede y el límite inclusivo aunque el visitante ya esté en otro día', () => {
    const midnight = new Date('2026-12-27T05:59:59Z');
    expect(localDate('America/Costa_Rica', midnight)).toBe('2026-12-26');
    expect(upcomingDates(series({ endsOn: '2027-01-02' }), 6, undefined, midnight)).toEqual([
      '2026-12-26',
      '2027-01-02',
    ]);
  });
  it('ancla la quincena al lunes y admite varios días sin inventar jornadas previas al inicio', () => {
    expect(
      upcomingDates(series({ frequency: 'biweekly', weekdays: [1, 6, 0] }), 5, undefined, now),
    ).toEqual(['2026-12-26', '2026-12-27', '2027-01-04', '2027-01-09', '2027-01-10']);
  });
  it('omite el mes sin día 31', () => {
    expect(
      upcomingDates(
        series({ frequency: 'monthly', weekdays: [], startsOn: '2026-12-31' }),
        3,
        undefined,
        now,
      ),
    ).toEqual(['2026-12-31', '2027-01-31', '2027-03-31']);
  });
  it('reserva cupo para activas, salta excepciones y extiende hasta completar la meta', () => {
    const event = series({
      target: 4,
      completed: 2,
      activeDates: ['2026-12-26'],
      exceptions: [
        { date: '2027-01-02', status: 'cancelled', players: 0 },
        { date: '2027-01-09', status: 'missed', players: 2 },
      ],
    });
    expect(upcomingDates(event, 6, undefined, now)).toEqual(['2026-12-26', '2027-01-16']);
    expect(upcomingDates(event, 1, '2027-01-17', now)).toEqual([]);
    expect(upcomingDates({ ...event, status: 'paused' }, 6, undefined, now)).toEqual([
      '2026-12-26',
    ]);
    expect(eventStatus({ ...event, completed: 4 })).toBe('ended');
  });
  it('no vuelve a ofrecer una fecha ya jugada hoy y permite ampliar la temporada', () => {
    const event = series({ completedDates: ['2026-12-26'], target: 1, completed: 1 });
    expect(upcomingDates(event, 4, undefined, now)).toEqual([]);
    expect(upcomingDates({ ...event, target: 2 }, 4, undefined, now)).toEqual(['2027-01-02']);
  });
});

function edition(date: string, points: number[], keys: string[]): Tournament {
  const players = keys.map((profileId, i) => ({
    profileId,
    id: date + i,
    name: i ? 'Luis' : 'Ana',
    tieBreaker: i,
    active: true,
  }));
  return {
    ...series(),
    id: date,
    ownerId: 'org',
    eventId: 'series',
    eventDate: date,
    status: 'finalizado',
    createdAt: date,
    publicSlug: date,
    isPublic: true,
    players,
    rounds: [
      {
        id: date,
        number: 1,
        seed: 1,
        status: 'completada',
        pods: [
          {
            id: date,
            number: 1,
            playerIds: players.map((p) => p.id),
            results: players.map((p, i) => ({
              playerId: p.id,
              points: points[i],
              kills: 0,
              outcome: points[i] === 3 ? 'win' : 'loss',
            })),
          },
        ],
      },
    ],
  };
}

describe('Clasificación del evento', () => {
  it('suma por cuenta aunque cambie el apodo, excluye activas, distingue homónimos y conserva ausencias', () => {
    const first = edition('2026-12-26', [3, 0, 0], ['a', 'b', 'c']);
    const second = edition('2027-01-02', [2, 3, 0], ['a', 'b', 'd']);
    second.players[0].name = 'Anita';
    const pending = edition('2027-01-09', [3, 0, 0], ['b', 'a', 'd']);
    pending.status = 'activo';
    const { rows, attendance, winners } = eventStandings([pending, second, first]);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({
      player: { name: 'Anita' },
      points: 5,
      roundsPlayed: 2,
      wins: 1,
      losses: 1,
      winRate: 50,
      rank: 1,
    });
    expect(rows[1].points).toBe(3);
    expect(attendance.get('a')).toEqual({ played: 2, titles: 1 });
    expect(attendance.get('d')).toEqual({ played: 1, titles: 0 });
    expect(winners.get(first.id)).toEqual(['Ana']);
  });
  it('comparte puestos al empatar en todos los criterios y no suma kills desactivadas', () => {
    const tournament = edition('2027-01-02', [0, 0, 0], ['a', 'b', 'c']);
    tournament.rounds[0].pods[0].results![0].kills = 2;
    const { rows } = eventStandings([tournament]);
    expect(rows.map((row) => row.rank)).toEqual([1, 1, 1]);
    expect(rows[0].kills).toBe(0);
  });
});

describe('nombre de cada jornada', () => {
  it('numera con el total solo si el evento lo tiene', () => {
    const name = (naming: 'date' | 'number' | 'name', target: number | null, number = 6) =>
      editionName({ name: 'Liga', naming, target }, '2027-01-02', number);
    expect(name('number', 8)).toBe('Liga · Fecha 6 de 8');
    expect(name('number', null)).toBe('Liga · Fecha 6');
    expect(name('number', 8, 9)).toBe('Liga · Fecha 9');
    expect(name('date', 8)).toBe('Liga · 02/01/2027');
    expect(name('name', 8)).toBe('Liga');
  });
  it('usa el idioma del evento', () => {
    const event = { name: 'League', naming: 'number', target: 8, language: 'en' } as const;
    expect(editionName(event, '2027-01-02', 6)).toBe('League · Matchday 6 of 8');
    expect(editionName(event, '2027-01-02', 9)).toBe('League · Matchday 9');
  });
});
