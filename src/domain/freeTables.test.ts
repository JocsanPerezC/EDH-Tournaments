import { describe, expect, it } from 'vitest';
import {
  alreadyMet,
  armTableError,
  finishedTables,
  FREE_TABLES_ROUNDS,
  canArmTable,
  freePlayers,
  freeTeams,
  nextTableNumber,
  playingTables,
  seatTeams,
  suggestTables,
  teamOptions,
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
      canArm: true,
    });
    // Nunca pide cerrarlo ni invitar más: eso lo decide quien organiza.
    expect(nextStep(tournament([table(1, 1, 'abc')], 'abc'))).toMatchObject({ free: 0 });
  });

  it('en Dual Commander una mesa son cuatro personas', () => {
    const dual = (players: string) => ({ ...tournament([], players), format: 'Dual Commander' });
    expect(teamOptions(dual('abcd'))).toEqual([4]);
    expect(teamOptions(tournament([]))).toEqual([3, 4, 5]);
    expect(canArmTable(dual('abcd'))).toBe(true);
    expect(armTableError(dual('abcde'), ['a', 'b', 'c'])).toBe('four');
    expect(armTableError(dual('abcde'), ['a', 'b', 'c', 'd'])).toBeUndefined();
    expect(nextStep(dual('abc'))).toEqual({ kind: 'players', activePlayers: 3, min: 4 });
  });

  describe('con parejas fijas', () => {
    /** ab, cd, ef y gh juegan juntas. */
    const paired = (rounds: Round[], players = 'abcdefgh') => {
      const t = tournament(rounds, players);
      return {
        ...t,
        format: 'Dual Commander',
        fixedPairs: true,
        players: t.players.map((player, index) => ({
          ...player,
          pairId: `p${Math.floor(index / 2)}`,
        })),
      };
    };

    it('sugiere dos parejas completas: la que más espera, contra quien menos ha enfrentado', () => {
      const t = paired([table(1, 1, 'abcd', 20), table(2, 2, 'efgh', 25)]);
      expect(freeTeams(t).map((team) => team.players.map(({ id }) => id).join(''))).toEqual([
        'ab',
        'cd',
        'ef',
        'gh',
      ]);
      const [best, ...others] = suggestTables(t, 2);
      expect(best).toEqual(['a', 'e']);
      expect(seatTeams(t, best)).toEqual(['a', 'b', 'e', 'f']);
      // Contra la que ya se enfrentó, de última.
      expect(others.at(-1)).toEqual(['a', 'c']);
      expect(alreadyMet(t, 'a', ['a', 'c'])).toEqual(['c']);
    });

    it('solo acepta mesas de dos parejas', () => {
      const t = paired([]);
      expect(armTableError(t, ['a', 'b', 'c', 'd'])).toBeUndefined();
      expect(armTableError(t, ['a', 'b', 'c', 'e'])).toBe('pairs');
      expect(armTableError(t, ['a', 'b', 'c'])).toBe('pairs');
    });

    it('quien no tiene pareja no detiene a las demás, y se pide armarla si no hay con quién jugar', () => {
      const t = paired([], 'abcdef');
      t.players[5].pairId = undefined as unknown as string;
      t.players[4].pairId = undefined as unknown as string;
      expect(freeTeams(t)).toHaveLength(2);
      expect(nextStep(t)).toMatchObject({ kind: 'tables', free: 2, canArm: true, pairs: true });
      t.players[0].active = t.players[1].active = false;
      expect(canArmTable(t)).toBe(false);
      expect(nextStep(t)).toEqual({ kind: 'pairs', unpaired: 2 });
      expect(nextStep(paired([], 'ab'))).toEqual({ kind: 'players', activePlayers: 2, min: 4 });
    });

    it('la clasificación tiene un puesto por pareja, solo por puntos', () => {
      const won = (round: Round): Round => {
        const [pod] = round.pods;
        const results = pod.results!.map((result, index) => ({
          ...result,
          points: index < 2 ? 3 : 0,
          outcome: index < 2 ? ('win' as const) : ('loss' as const),
        }));
        return { ...round, pods: [{ ...pod, results }] };
      };
      const t = paired([won(table(1, 1, 'abcd', 10)), won(table(2, 1, 'efab', 20))]);
      expect(standings(t).map((row) => [row.player.id, row.partner?.id, row.rank])).toEqual([
        ['a', 'b', 1],
        ['e', 'f', 1],
        ['c', 'd', 3],
        ['g', 'h', 3],
      ]);
    });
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
