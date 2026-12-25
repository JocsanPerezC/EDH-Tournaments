import { describe, expect, it } from 'vitest';
import { attendance } from '@/domain/attendance';
import type { Tournament } from '@/domain/types';

const edition = (
  day: number,
  seated: string[],
  { absent = [], ...extra }: { absent?: string[] } & Partial<Tournament> = {},
): Tournament => ({
  id: `t${day}`,
  ownerId: 'owner',
  name: `t${day}`,
  format: 'Commander',
  information: '',
  plannedRounds: 1,
  status: 'finalizado',
  isPublic: true,
  publicSlug: `t${day}`,
  maxPlayers: 8,
  maxTables: 2,
  createdAt: `2026-11-0${day}T10:00:00Z`,
  // El id de la inscripción cambia en cada torneo; la persona es su cuenta.
  players: [...seated, ...absent].map((name) => ({
    id: `${name}-${day}`,
    name,
    profileId: name,
    active: true,
    tieBreaker: 0,
  })),
  rounds: [
    {
      id: `r${day}`,
      number: 1,
      status: 'completada',
      seed: 1,
      pods: [{ id: `p${day}`, number: 1, playerIds: seated.map((name) => `${name}-${day}`) }],
    },
  ],
  ...extra,
});

describe('attendance', () => {
  it('cuenta quién jugó, quién llegó por primera vez y quién volvió', () => {
    const result = attendance([
      edition(3, ['ana', 'eva']),
      edition(1, ['ana', 'beto', 'caro']),
      edition(2, ['ana', 'beto', 'dani', 'eva'], { absent: ['caro'] }),
    ]);
    expect(result.dates.map((d) => [d.tournament.id, d.players, d.newcomers])).toEqual([
      ['t1', 3, undefined],
      ['t2', 4, 2],
      ['t3', 2, 0],
    ]);
    expect(result).toMatchObject({ average: 3, players: 5, returning: 3 });
  });

  it('omite los torneos en curso y los que terminaron sin jugarse', () => {
    const result = attendance([
      edition(1, ['ana'], { status: 'activo' }),
      edition(2, ['ana'], { rounds: [] }),
    ]);
    expect(result).toEqual({ dates: [], average: 0, players: 0, returning: 0 });
  });
});
