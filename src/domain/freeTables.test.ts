import { describe, expect, it } from 'vitest';
import {
  alreadyMet,
  armTableError,
  finishedTables,
  FREE_TABLES_ROUNDS,
  freePlayers,
  nextTableNumber,
  playingTables,
  suggestTables,
} from '@/domain/freeTables';
import { nextStep } from '@/domain/nextStep';
import { playerSpot } from '@/domain/playerSpot';
import { standings } from '@/domain/scoring';
import { tournamentStatistics } from '@/domain/statistics';
import { hasWinners, type Round, type Tournament } from '@/domain/types';

const at = (minute: number) => new Date(Date.UTC(2027, 0, 1, 18, minute)).toISOString();
/** Una mesa: su número, quiénes (el primero gana) y cuándo terminó, si terminó. */
const table = (number: number, seat: number, players: string, ended?: number): Round => ({
  id: `r${number}`,
  number,
  status: ended === undefined ? 'activa' : 'completada',
  seed: 0,
  startedAt: at(0),
  endedAt: ended === undefined ? undefined : at(ended),
  pods: [
    {
      id: `m${number}`,
      number: seat,
      playerIds: [...players],
      results:
        ended === undefined
          ? undefined
          : [...players].map((playerId, index) => ({
              playerId,
              points: index ? 0 : 3,
              kills: 0,
              outcome: index ? 'loss' : 'win',
            })),
    },
  ],
});
const tournament = (rounds: Round[], players = 'abcdefgh'): Tournament => ({
  id: 't',
  ownerId: 'o',
  name: 'Casual',
  format: 'Commander',
  information: '',
  freeTables: true,
  plannedRounds: FREE_TABLES_ROUNDS,
  status: 'activo',
  isPublic: true,
  publicSlug: 'casual',
  maxPlayers: 32,
  maxTables: 8,
  players: [...players].map((id, index) => ({
    id,
    name: id.toUpperCase(),
    active: true,
    tieBreaker: index,
  })),
  rounds,
  createdAt: at(0),
});
const ids = (t: Tournament) => freePlayers(t).map(({ player }) => player.id);

describe('Mesas libres', () => {
  it('al terminar su mesa quedan libres aunque las otras sigan', () => {
    const t = tournament([table(1, 1, 'abc', 30), table(2, 2, 'def')]);
    expect(playingTables(t).map((round) => round.id)).toEqual(['r2']);
    // Primero quienes no han jugado; después, quienes terminaron antes.
    expect(ids(t)).toEqual(['g', 'h', 'a', 'b', 'c']);
    expect(freePlayers(t)[0]).toMatchObject({ since: undefined, tables: 0 });
    expect(freePlayers(t)[2]).toMatchObject({ since: Date.parse(at(30)), tables: 1 });
  });

  it('quien se retiró no sale entre las personas libres', () => {
    const t = tournament([]);
    t.players[0].active = false;
    expect(ids(t)).not.toContain('a');
  });

  it('sugiere a quien más espera con quienes menos se ha cruzado', () => {
    const t = tournament([table(1, 1, 'abcd', 20), table(2, 2, 'efgh', 25)]);
    const [best] = suggestTables(t, 4);
    expect(best[0]).toBe('a');
    // Dos de cada mesa anterior: con ocho personas no se puede repetir menos.
    expect(best.filter((id) => 'abcd'.includes(id))).toHaveLength(2);
    expect(alreadyMet(t, 'a', best)).toHaveLength(1);
    // «Sugerir otra» pasa por grupos distintos y nunca deja fuera a quien más espera.
    const groups = suggestTables(t, 3);
    expect(new Set(groups.map((group) => [...group].sort().join())).size).toBe(groups.length);
    expect(groups.every((group) => group.includes('a') && group.length === 3)).toBe(true);
  });

  it('sin gente suficiente no sugiere, y con mucha no se vuelve lenta', () => {
    expect(suggestTables(tournament([], 'ab'), 3)).toEqual([]);
    const crowd = tournament([]);
    crowd.players = Array.from({ length: 256 }, (_, index) => ({
      id: `p${index}`,
      name: `P${index}`,
      active: true,
      tieBreaker: index,
    }));
    expect(suggestTables(crowd, 5).length).toBeLessThan(400);
  });

  it('usa la mesa desocupada de número más bajo', () => {
    expect(nextTableNumber(tournament([]))).toBe(1);
    const t = tournament([table(1, 1, 'abc', 30), table(2, 2, 'def'), table(3, 3, 'gh')]);
    expect(nextTableNumber(t)).toBe(1);
  });

  it('dice por qué no se puede armar una mesa', () => {
    const t = tournament([table(1, 1, 'abc')]);
    expect(armTableError(t, ['d', 'e', 'f'])).toBeUndefined();
    expect(armTableError(t, ['d', 'e'])).toBe('size');
    expect(armTableError(t, ['d', 'e', 'e'])).toBe('size');
    expect(armTableError(t, ['a', 'd', 'e'])).toBe('busy');
    expect(armTableError({ ...t, status: 'finalizado' }, ['d', 'e', 'f'])).toBe('finished');
  });

  it('las terminadas van de la más reciente a la más antigua', () => {
    const t = tournament([table(1, 1, 'abc', 50), table(2, 2, 'def', 30)]);
    expect(finishedTables(t).map((round) => round.id)).toEqual(['r1', 'r2']);
  });

  it('la clasificación es solo por puntos: con los mismos, comparten puesto', () => {
    // A gana 1 de 1 y B gana 1 de 2: mismos puntos, distinto win rate.
    const t = tournament([table(1, 1, 'acd', 10), table(2, 1, 'bcd', 20), table(3, 1, 'ebf', 30)]);
    const rank = Object.fromEntries(standings(t).map((row) => [row.player.id, row.rank]));
    expect([rank.a, rank.b, rank.e]).toEqual([1, 1, 1]);
    expect(rank.c).toBe(4);
    expect(standings(t).find((row) => row.player.id === 'b')?.roundsPlayed).toBe(2);
  });

  it('no hay ganador hasta que se cierra', () => {
    const t = tournament([table(1, 1, 'abc', 10)]);
    expect(hasWinners(t)).toBe(false);
    expect(hasWinners({ ...t, status: 'finalizado' })).toBe(true);
  });

  it('el siguiente paso son las mesas y la gente libre', () => {
    expect(nextStep(tournament([], 'ab'))).toEqual({ kind: 'players', activePlayers: 2 });
    expect(nextStep(tournament([table(1, 1, 'abc')]))).toEqual({
      kind: 'tables',
      playing: 1,
      free: 5,
    });
    // Nunca pide cerrarlo ni invitar más: eso lo decide quien organiza.
    expect(nextStep(tournament([table(1, 1, 'abc')], 'abc'))).toMatchObject({ free: 0 });
  });

  it('cada quien ve su mesa aunque haya otra más nueva', () => {
    const t = tournament([table(1, 4, 'abc'), table(2, 2, 'def')]);
    expect(playerSpot(t, 'A')?.table?.number).toBe(4);
    expect(playerSpot(t, 'G')?.table).toBeUndefined();
  });

  it('las mesas de otros no cortan una racha, y no hay asistencia ni remontada', () => {
    const t = tournament([table(1, 1, 'abc', 10), table(2, 2, 'def', 15), table(3, 1, 'abg', 30)]);
    const statistics = tournamentStatistics(t);
    expect(statistics.unstoppable).toMatchObject({ value: 2, players: [{ id: 'a' }] });
    expect(statistics.perfectAttendance.players).toEqual([]);
    expect(statistics.comeback.players).toEqual([]);
  });
});
