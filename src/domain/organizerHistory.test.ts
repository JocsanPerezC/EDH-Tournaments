import { describe, expect, it } from 'vitest';
import { newEventDraft, type EventSeries } from '@/domain/events';
import { organizerHistory } from '@/domain/organizerHistory';
import type { Player, Tournament } from '@/domain/types';

const players: Player[] = ['Ana', 'Bruno', 'Carla'].map((name) => ({
  id: name,
  profileId: name,
  name,
  active: true,
  tieBreaker: 0,
}));

/** Torneo de una mesa donde gana `winner`; sin ganador, no se jugó. */
const tournament = (
  id: string,
  endedAt: string,
  winner?: string,
  extra: Partial<Tournament> = {},
) =>
  ({
    id,
    name: id,
    format: 'Commander',
    status: 'finalizado',
    createdAt: '2026-01-01T00:00:00Z',
    players,
    rounds: winner
      ? [
          {
            id: id + '-r1',
            number: 1,
            status: 'completada',
            seed: 1,
            endedAt,
            pods: [
              {
                id: id + '-m1',
                number: 1,
                playerIds: players.map((player) => player.id),
                results: players.map(({ id: playerId }) => ({
                  playerId,
                  points: playerId === winner ? 3 : 0,
                  kills: 0,
                  outcome: playerId === winner ? 'win' : 'loss',
                })),
              },
            ],
          },
        ]
      : [],
    ...extra,
  }) as Tournament;

const event = (changes: Partial<EventSeries>): EventSeries => ({
  ...newEventDraft(),
  id: 'e1',
  name: 'Temporada',
  exceptions: [],
  activeDates: [],
  completed: 0,
  ...changes,
});
const names = (entry: { champions: Player[] }) => entry.champions.map((player) => player.name);

describe('Historial de quien organiza', () => {
  it('deja fuera lo que sigue en juego y pone primero lo más reciente', () => {
    const history = organizerHistory(
      [
        tournament('viejo', '2026-03-01T20:00:00Z', 'Ana'),
        tournament('nuevo', '2026-05-01T20:00:00Z', 'Bruno'),
        tournament('en curso', '2026-06-01T20:00:00Z', 'Ana', { status: 'activo' }),
      ],
      [event({ status: 'active' })],
    );
    expect(history.map(({ id }) => id)).toEqual(['nuevo', 'viejo']);
    expect(history.map(names)).toEqual([['Bruno'], ['Ana']]);
    expect(history[0]).toMatchObject({ kind: 'torneos', players: 3 });
  });

  it('un evento junta sus fechas: cuántas se jugaron, quién lo ganó y cuándo terminó', () => {
    const inEvent = { eventId: 'e1' };
    const [first] = organizerHistory(
      [
        tournament('f1', '2026-03-01T20:00:00Z', 'Carla', inEvent),
        tournament('f2', '2026-03-08T20:00:00Z', 'Carla', inEvent),
        tournament('suelto', '2026-02-01T20:00:00Z', 'Ana'),
      ],
      [event({ status: 'ended' })],
    ).filter(({ kind }) => kind === 'eventos');
    expect(first).toMatchObject({ dates: 2, players: 3, finishedAt: '2026-03-08T20:00:00Z' });
    expect(names(first)).toEqual(['Carla']);
  });

  it('lo que terminó sin jugarse no tiene ganador', () => {
    const history = organizerHistory(
      [tournament('vacío', '')],
      [event({ status: 'ended', endsOn: '2026-04-30' })],
    );
    expect(history.map(names)).toEqual([[], []]);
    expect(history[0]).toMatchObject({ kind: 'eventos', dates: 0, finishedAt: '2026-04-30' });
  });
});
