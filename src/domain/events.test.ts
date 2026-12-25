import { describe, expect, it } from 'vitest';
import {
  daysUntil,
  editionName,
  eventAgenda,
  seasonPath,
  eventStatus,
  localDate,
  newEventDraft,
  upcomingDates,
  type EventSeries,
} from '@/domain/events';
import { eventStandings, playerEvents } from '@/domain/eventStandings';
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
    const { rows, points, winners } = eventStandings([pending, second, first]);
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
    // Cada fecha por separado: suman el total y quien faltó no tiene entrada.
    for (const row of rows)
      expect([...points.get(row.player.id)!.values()].reduce((a, b) => a + b, 0)).toBe(row.points);
    expect(points.get('a')?.size).toBe(2);
    expect(points.get('d')?.size).toBe(1);
    expect(winners.get(first.id)?.map((player) => player.name)).toEqual(['Ana']);
  });
  it('comparte puestos al empatar en todos los criterios y no suma kills desactivadas', () => {
    const tournament = edition('2027-01-02', [0, 0, 0], ['a', 'b', 'c']);
    tournament.rounds[0].pods[0].results![0].kills = 2;
    const { rows } = eventStandings([tournament]);
    expect(rows.map((row) => row.rank)).toEqual([1, 1, 1]);
    expect(rows[0].kills).toBe(0);
  });
});

describe('Eventos de un jugador', () => {
  const joined = (id: string, me: string, extra = {}) => ({
    id,
    name: id,
    format: 'Commander',
    status: 'active' as const,
    endsOn: null,
    timeZone: 'America/Costa_Rica',
    target: null,
    me,
    tournaments: [
      edition('2026-12-26', [3, 0, 0], ['a', 'b', 'c']),
      edition('2027-01-02', [3, 0, 0], ['b', 'c', 'd']),
      edition('2027-01-09', [3, 0, 0], ['a', 'c', 'd']),
    ],
    ...extra,
  });
  it('usa la clasificación del evento y dice qué fechas jugó', () => {
    const [result] = playerEvents([joined('Evento', 'a')]);
    const { rows } = eventStandings(joined('Evento', 'a').tournaments);
    expect(result.standing).toEqual(rows.find((row) => row.player.id === 'a'));
    expect(result).toMatchObject({ playerCount: 4, dates: 3, attended: [1, 3], ended: false });
    expect(result.standing.points).toBe(6);
  });
  it('deja al final las terminadas y omite las que no jugó', () => {
    const results = playerEvents([
      joined('Completa', 'a', { target: 3 }),
      joined('Sin jugar', 'z'),
      joined('En curso', 'a'),
    ]);
    expect(results.map(({ name, ended }) => [name, ended])).toEqual([
      ['En curso', false],
      ['Completa', true],
    ]);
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

describe('camino del evento', () => {
  const now = new Date('2027-01-16T18:00:00Z');
  const base = {
    ...newEventDraft(),
    id: 'liga',
    name: 'Liga',
    timeZone: 'America/Costa_Rica',
    startsOn: '2027-01-02',
    weekdays: [6],
    exceptions: [{ date: '2027-01-09', status: 'cancelled' as const, players: 0 }],
    completed: 1,
    completedDates: ['2027-01-02'],
    activeDates: [] as string[],
    canManage: true,
  };
  const played = {
    ...edition('2027-01-02', [3, 0, 0], ['a', 'b', 'c']),
    eventDate: '2027-01-02',
    eventNumber: 1,
  };
  const steps = (event: Parameters<typeof seasonPath>[0]) =>
    seasonPath(event, now).map(({ date, state, number }) => [date.slice(5), state, number]);

  it('ordena lo jugado, lo cancelado y las fechas que faltan para el total', () => {
    expect(steps({ ...base, target: 4, tournaments: [played] })).toEqual([
      ['01-02', 'played', 1],
      ['01-09', 'cancelled', undefined],
      ['01-16', 'next', 2],
      ['01-23', 'upcoming', 3],
      ['01-30', 'upcoming', 4],
    ]);
  });
  it('marca la jornada abierta como actual y sin total muestra las cuatro siguientes', () => {
    const open = {
      ...played,
      id: 'open',
      eventDate: '2027-01-16',
      eventNumber: 2,
      status: 'activo' as const,
    };
    const path = steps({
      ...base,
      target: null,
      activeDates: ['2027-01-16'],
      tournaments: [played, open],
    });
    expect(path[2]).toEqual(['01-16', 'active', 2]);
    expect(path.slice(3)).toEqual([
      ['01-23', 'upcoming', 3],
      ['01-30', 'upcoming', 4],
      ['02-06', 'upcoming', 5],
      ['02-13', 'upcoming', 6],
    ]);
  });
  it('en pausa solo conserva lo que ya pasó', () => {
    expect(steps({ ...base, status: 'paused', target: 4, tournaments: [played] })).toHaveLength(2);
  });
});

describe('agenda de varios eventos', () => {
  it('mezcla las fechas por día y hora, y omite los eventos en pausa', () => {
    const now = new Date('2027-01-16T18:00:00Z');
    const event = (id: string, startTime: string, weekdays: number[], status = 'active') =>
      ({
        ...newEventDraft(),
        id,
        startTime,
        weekdays,
        status,
        startsOn: '2027-01-01',
        timeZone: 'America/Costa_Rica',
        exceptions: [],
        completed: 0,
        activeDates: [],
      }) as EventSeries;
    const agenda = eventAgenda(
      [
        event('tarde', '19:00', [0, 6]),
        event('dia', '10:00', [0]),
        event('no', '10:00', [6], 'paused'),
      ],
      now,
    );
    expect(agenda.slice(0, 3).map(({ event: { id }, date }) => [id, date])).toEqual([
      ['tarde', '2027-01-16'],
      ['dia', '2027-01-17'],
      ['tarde', '2027-01-17'],
    ]);
    expect(agenda.some((item) => item.event.id === 'no')).toBe(false);
    expect(daysUntil(agenda[1].event, agenda[1].date, now)).toBe(1);
  });
});
