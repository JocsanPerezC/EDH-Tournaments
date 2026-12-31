import { describe, expect, it } from 'vitest';
import { nextStep } from '@/domain/nextStep';
import {
  byePoints,
  canSeparate,
  makePairTables,
  matchPartners,
  pairLineNames,
  pairRoundError,
  podSides,
  randomPairs,
  restedPods,
  restingPlayers,
  swapPairs,
  unpairedPlayers,
  withPartnersTogether,
} from '@/domain/pairs';
import { playerSpot } from '@/domain/playerSpot';
import { standings } from '@/domain/scoring';
import type { Pod, Round, Tournament } from '@/domain/types';

/** Parejas a0+a1, b0+b1, … */
function tournament(letters: string, rounds: Round[] = []): Tournament {
  return {
    id: 't',
    ownerId: 'o',
    name: 'Dual',
    format: 'Dual Commander',
    fixedPairs: true,
    information: '',
    plannedRounds: 4,
    status: 'activo',
    isPublic: true,
    publicSlug: 'dual',
    maxPlayers: 32,
    maxTables: 8,
    players: [...letters].flatMap((letter, index) =>
      [0, 1].map((side) => ({
        id: letter + side,
        name: letter + side,
        active: true,
        tieBreaker: index * 2 + side,
        pairId: letter,
      })),
    ),
    rounds,
    createdAt: '',
  };
}
const ids = (letters: string) => [...letters].flatMap((letter) => [letter + 0, letter + 1]);
/** Una mesa donde gana la primera pareja, o el descanso de una sola. */
const pod = (id: string, letters: string, points = 3): Pod => ({
  id,
  number: 1,
  playerIds: ids(letters),
  results: ids(letters).map((playerId, index) => ({
    playerId,
    points: index < 2 ? points : 0,
    kills: 0,
    firstBlood: false,
    outcome: index < 2 ? 'win' : 'loss',
  })),
});
const round = (number: number, pods: Pod[], status: Round['status'] = 'completada'): Round => ({
  id: `r${number}`,
  number,
  status,
  seed: 1,
  pods,
});
const letters = (table: string[]) => [...new Set(table.map((id) => id[0]))].join('');

describe('Armar una ronda de parejas fijas', () => {
  it('cada mesa es de dos parejas completas y sobra una sola', () => {
    const tables = makePairTables(tournament('abcde'), {}, 7);
    expect(tables.map((table) => table.length)).toEqual([4, 4, 2]);
    expect(tables.flat().sort()).toEqual(ids('abcde').sort());
    for (const table of tables)
      for (let seat = 0; seat < table.length; seat += 2)
        expect(table[seat][0]).toBe(table[seat + 1][0]);
  });

  it('nadie descansa dos veces antes de que descansen todos, ni repite rival si se puede', () => {
    const current = tournament('abcde');
    const rested: string[] = [];
    const played = new Set<string>();
    for (let number = 1; number <= 5; number++) {
      const tables = makePairTables(current, {}, number);
      rested.push(letters(tables[2]));
      for (const table of tables.slice(0, 2)) played.add([...letters(table)].sort().join(''));
      current.rounds.push(
        round(
          number,
          tables.map((table, index) => pod(`${number}-${index}`, letters(table))),
        ),
      );
    }
    expect(rested.sort().join('')).toBe('abcde');
    expect(played.size).toBeGreaterThanOrEqual(9);
  });

  it('entre quienes han descansado lo mismo, descansa quien va más abajo', () => {
    const points = Object.fromEntries(ids('abc').map((id) => [id, id[0] === 'b' ? 0 : 3]));
    expect(letters(makePairTables(tournament('abc'), points, 1)[1])).toBe('b');
  });

  it('avisa si alguien activo no tiene pareja; si la suya se retiró, tampoco', () => {
    const current = tournament('abc');
    expect(pairRoundError(current)).toBeUndefined();
    current.players[0].active = false;
    expect(unpairedPlayers(current).map((player) => player.id)).toEqual(['a1']);
    expect(pairRoundError(current)).toBe('unpaired');
    expect(nextStep(current).kind).toBe('pairs');
    expect(pairRoundError(tournament('a'))).toBe('minimum');
  });

  it('arma al azar a quienes faltan y deja esperando a quien sobre', () => {
    const current = tournament('ab');
    current.players.forEach((player) => (player.pairId = undefined));
    current.players[3].active = false;
    const pairs = randomPairs(current, 3);
    expect(pairs).toHaveLength(1);
    expect(new Set(pairs[0]).size).toBe(2);
    expect(pairs[0]).not.toContain('b1');
  });
});

describe('Dual Commander con parejas que cambian', () => {
  const changing = (count: number, rounds: Round[] = []): Tournament => ({
    ...tournament('', rounds),
    fixedPairs: undefined,
    players: Array.from({ length: count }, (_, index) => ({
      id: `p${index}`,
      name: `P${index}`,
      active: true,
      tieBreaker: index,
    })),
  });

  it('solo se juega con un número par de personas, cuatro como mínimo', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((count) => pairRoundError(changing(count)))).toEqual([
      'fewPlayers',
      'fewPlayers',
      undefined,
      'odd',
      undefined,
      'odd',
      undefined,
    ]);
    expect(nextStep(changing(7))).toEqual({ kind: 'even', activePlayers: 7 });
    expect(nextStep(changing(3))).toEqual({ kind: 'players', activePlayers: 3, min: 4 });
    // Los demás formatos siguen igual.
    expect(pairRoundError({ ...changing(7), format: 'Commander' })).toBeUndefined();
    expect(nextStep({ ...changing(7), format: 'Commander' }).kind).toBe('generate');
  });

  it('todas las mesas son de cuatro y, si sobran dos, descansan por turnos', () => {
    expect(makePairTables(changing(8), {}, 1).map((table) => table.length)).toEqual([4, 4]);
    const current = changing(6);
    const rested: string[] = [];
    for (let number = 1; number <= 3; number++) {
      const [table, resting] = makePairTables(current, {}, number);
      expect([table.length, resting.length]).toEqual([4, 2]);
      rested.push(...resting);
      current.rounds.push(
        round(number, [
          { id: `m${number}`, number: 1, playerIds: table },
          { id: `d${number}`, number: 2, playerIds: resting },
        ]),
      );
    }
    expect(new Set(rested).size).toBe(6);
  });

  it('el descanso vale una victoria, sin contar a la otra persona como rival', () => {
    const current = changing(6, [
      round(1, [
        {
          id: 'x',
          number: 1,
          playerIds: ['p0', 'p1', 'p2', 'p3'],
          results: ['p0', 'p1', 'p2', 'p3'].map((playerId, index) => ({
            playerId,
            points: index < 2 ? 5 : 0,
            kills: 0,
            outcome: index < 2 ? ('win' as const) : ('loss' as const),
          })),
        },
        { id: 'z', number: 2, playerIds: ['p4', 'p5'] },
      ]),
    ]);
    [current.rounds[0].pods[1]] = restedPods(current, current.rounds[0]);
    const row = standings(current).find(({ player }) => player.id === 'p4')!;
    expect(row).toMatchObject({ points: 5, wins: 1, opponents: [], opponentStrength: 0 });
    expect(
      playerSpot({ ...current, rounds: [{ ...current.rounds[0], status: 'activa' }] }, 'P4'),
    ).toMatchObject({ resting: true });
  });

  it('en el borrador se cambia a una persona por otra, también por quien descansa', () => {
    const draft = round(
      1,
      [
        { id: 'x', number: 1, playerIds: ['p0', 'p1', 'p2', 'p3'] },
        { id: 'z', number: 2, playerIds: ['p4', 'p5'] },
      ],
      'borrador',
    );
    expect(swapPairs(changing(6), draft, 'p1', 'p4')).toBe(true);
    expect(draft.pods.map((item) => item.playerIds)).toEqual([
      ['p0', 'p4', 'p2', 'p3'],
      ['p1', 'p5'],
    ]);
  });
});

describe('Cambiar parejas de mesa', () => {
  const draft = () => round(1, [pod('x', 'ab'), pod('y', 'cd'), pod('z', 'e')], 'borrador');

  it('se mueven las dos personas, también con la que descansa', () => {
    const current = draft();
    expect(swapPairs(tournament('abcde'), current, 'b1', 'c0')).toBe(true);
    expect(current.pods.map((item) => letters(item.playerIds))).toEqual(['ac', 'bd', 'e']);
    expect(swapPairs(tournament('abcde'), current, 'a0', 'e0')).toBe(true);
    expect(current.pods.map((item) => letters(item.playerIds))).toEqual(['ec', 'bd', 'a']);
  });

  it('no cambia nada en la misma mesa ni con la ronda iniciada', () => {
    expect(swapPairs(tournament('abcde'), draft(), 'a0', 'b0')).toBe(false);
    expect(swapPairs(tournament('abcde'), { ...draft(), status: 'activa' }, 'a0', 'c0')).toBe(
      false,
    );
  });

  it('una pareja que ya está en una ronda no se separa', () => {
    const current = tournament('abc', [round(1, [pod('x', 'ab')])]);
    expect(canSeparate(current, 'a0')).toBe(false);
    expect(canSeparate(current, 'c0')).toBe(true);
  });
});

describe('Puntos de una pareja', () => {
  it('quien descansa recibe lo que valió ganar en la ronda, o en la anterior', () => {
    const current = tournament('abc', [round(1, [pod('x', 'ab', 5), pod('z', 'c')])]);
    expect(byePoints(current, current.rounds[0])).toBe(5);
    const tied = pod('y', 'ac');
    tied.results!.forEach((result) => Object.assign(result, { points: 1, outcome: 'draw' }));
    current.rounds.push(round(2, [tied, pod('w', 'b')], 'activa'));
    expect(byePoints(current, current.rounds[1])).toBe(5);
    expect(restedPods(current, current.rounds[1])[0].results).toMatchObject([
      { playerId: 'b0', points: 5, outcome: 'win' },
      { playerId: 'b1', points: 5, outcome: 'win' },
    ]);
  });

  it('hay un puesto por pareja y sus puntos no se suman dos veces', () => {
    const rows = standings(
      tournament('abc', [round(1, [pod('x', 'ab'), { ...pod('z', 'c'), number: 2 }])]),
    );
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.player.id === 'a0')).toMatchObject({
      partner: { id: 'a1' },
      points: 3,
      wins: 1,
      roundsPlayed: 1,
    });
    expect(rows.at(-1)).toMatchObject({ player: { id: 'b0' }, points: 0, losses: 1 });
  });

  it('el jugador ve a su pareja, o que descansa', () => {
    const current = tournament('abc', [round(1, [pod('x', 'ab'), pod('z', 'c')], 'activa')]);
    current.rounds[0].pods.forEach((item) => delete item.results);
    expect(playerSpot(current, 'a1')).toMatchObject({ partner: { id: 'a0' }, playerCount: 3 });
    expect(playerSpot(current, 'c0')).toMatchObject({ resting: true });
    expect(restingPlayers(current, current.rounds[0]).map(({ id }) => id)).toEqual(['c0', 'c1']);
  });

  it('un reporte de la mesa vale igual para los dos; si se contradice, no se adivina', () => {
    const sides = [ids('a'), ids('b')];
    const results = pod('x', 'ab').results!;
    results[1].points = 0;
    expect(matchPartners(results, sides).map((item) => item.points)).toEqual([3, 3, 0, 0]);
    results[1].outcome = 'loss';
    expect(matchPartners(results, sides).map((item) => item.outcome)).toEqual([
      undefined,
      undefined,
      'loss',
      'loss',
    ]);
  });
});

it('al leer un torneo, cada quien queda junto a su pareja', () => {
  const mixed = { ...pod('x', 'ab'), playerIds: ['a0', 'b1', 'a1', 'b0'] };
  const read = withPartnersTogether(tournament('ab', [round(1, [mixed])]));
  expect(podSides(read, read.rounds[0].pods[0])).toEqual([ids('a'), ids('b')]);
});

it('una línea «A + B» son dos nombres', () => {
  expect(pairLineNames(' Ana + Beto ')).toEqual(['Ana', 'Beto']);
  expect(pairLineNames('Carla')).toEqual(['Carla']);
  expect(pairLineNames('Dani +')).toEqual(['Dani']);
});
