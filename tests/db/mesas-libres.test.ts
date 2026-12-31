import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FREE_TABLES_ROUNDS } from '@/domain/freeTables';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let owner: string;
let ana: string;
let tournament: string;
let slug: string;
const seats = Object.fromEntries(
  ['ana', 'beto', 'carla', 'dani', 'eva', 'fabi'].map((name) => [name, randomUUID()]),
) as Record<'ana' | 'beto' | 'carla' | 'dani' | 'eva' | 'fabi', string>;

const create = (columns: string, values: string) =>
  db.as(
    owner,
    `insert into tournaments(owner_id, name, format, status, is_public, ${columns})
     values ($1, 'Casual', 'Commander', 'activo', true, ${values}) returning id, public_slug`,
    [owner],
  );
/** Arma una mesa como la web: su ronda ya en juego, el pod y sus asientos. */
async function arm(number: number, table: number, players: string[]) {
  const [round, pod] = [randomUUID(), randomUUID()];
  await db.as(
    owner,
    `insert into rounds(id, tournament_id, number, status, seed, started_at)
     values ($1, $2, $3, 'activa', 1, now())`,
    [round, tournament, number],
  );
  await db.as(owner, 'insert into pods(id, round_id, number) values ($1, $2, $3)', [
    pod,
    round,
    table,
  ]);
  await db.as(
    owner,
    'insert into pod_players(pod_id, player_id) select $1, unnest($2::uuid[]) returning pod_id',
    [pod, players],
  );
  return { round, pod };
}
async function finish({ round, pod }: { round: string; pod: string }, points: [string, number][]) {
  for (const [player, value] of points)
    await db.as(
      owner,
      `insert into pod_results(pod_id, player_id, points, kills, outcome)
       values ($1, $2, $3, 0, $4)`,
      [pod, player, value, value > 1 ? 'win' : 'loss'],
    );
  await db.as(owner, "update rounds set status = 'completada', ended_at = now() where id = $1", [
    round,
  ]);
}
const table = async () =>
  (
    await db.as<{ value: { freeTables: boolean; table: { number: number } | null } }>(
      ana,
      'select get_my_tournament_table($1) as value',
      [tournament],
    )
  )[0].value;

beforeAll(async () => {
  db = await createDatabase();
  owner = await db.account('organizer');
  ana = await db.account('player');
  [{ id: tournament, public_slug: slug }] = (await create(
    'free_tables, planned_rounds, listed',
    `true, ${FREE_TABLES_ROUNDS}, true`,
  )) as { id: string; public_slug: string }[];
  for (const [name, id] of Object.entries(seats))
    await db.admin(
      'insert into players(id, tournament_id, name, profile_id) values ($1, $2, $3, $4)',
      [id, tournament, name, name === 'ana' ? ana : null],
    );
});
afterAll(() => db.close());

describe('Mesas libres', () => {
  it('sin decir nada, un torneo es por rondas', async () => {
    const [{ id }] = await create('planned_rounds', '3');
    expect(
      await db.as(owner, 'select free_tables from tournaments where id = $1', [id as string]),
    ).toEqual([{ free_tables: false }]);
    await expect(create('free_tables, planned_rounds', 'true, 3')).rejects.toThrow(
      'tournaments_free_tables_check',
    );
  });

  it('dos mesas a la vez, sin nadie en ambas', async () => {
    const first = await arm(1, 1, [seats.ana, seats.beto, seats.carla]);
    expect(await table()).toMatchObject({ freeTables: true, table: { number: 1 } });
    await expect(arm(2, 2, [seats.ana, seats.dani, seats.eva])).rejects.toThrow('already seated');
    await db.as(owner, 'delete from rounds where tournament_id = $1 and number = 2', [tournament]);
    const second = await arm(2, 2, [seats.dani, seats.eva, seats.fabi]);

    // Al terminar la suya, quedan libres aunque la otra siga.
    await finish(first, [
      [seats.ana, 3],
      [seats.beto, 0],
      [seats.carla, 1],
    ]);
    expect((await table()).table).toBeNull();
    // Con una mesa nueva en juego, la anterior ya no se puede reabrir: estarían en dos.
    const third = await arm(3, 1, [seats.ana, seats.beto, seats.carla]);
    const reopen = () =>
      db.as(owner, "update rounds set status = 'activa' where id = $1", [first.round]);
    await expect(reopen()).rejects.toThrow('already seated');
    await finish(second, [
      [seats.dani, 4],
      [seats.eva, 0],
      [seats.fabi, 0],
    ]);
    await finish(third, [
      [seats.beto, 4],
      [seats.ana, 1],
      [seats.carla, 0],
    ]);
  });

  it('la clasificación es solo por puntos, igual que en la web', async () => {
    const [{ value }] = await db.as<{ value: Tournament }>(
      null,
      'select get_public_tournament($1) as value',
      [slug],
    );
    expect(value.freeTables).toBe(true);
    // Ana, Beto y Dani tienen 4 puntos con récords distintos: comparten el primer puesto.
    const ranks = standings(value).map((row) => [row.player.name, row.points, row.rank]);
    expect(ranks.slice(0, 4)).toEqual(
      expect.arrayContaining([
        [expect.any(String), 4, 1],
        ['dani', 4, 1],
      ]),
    );
    const mine = standings(value).find((row) => row.player.id === seats.ana)!;
    const [result] = await db.as(ana, 'select * from get_my_player_tournament_results()');
    expect(result).toMatchObject({ position: mine.rank, points: 4, rounds_played: 2 });
    expect(mine.rank).toBe(1);
  });

  it('no termina hasta que lo cierra quien organiza', async () => {
    await db.admin("update rounds set ended_at = now() - interval '3 days'");
    await db.admin('select finalize_idle_tournaments()');
    expect(await db.as(ana, 'select status, free_tables from get_my_player_tournaments()')).toEqual(
      [{ status: 'activo', free_tables: true }],
    );
    expect(await db.as(ana, 'select podiums from get_my_player_statistics()')).toEqual([
      { podiums: 0 },
    ]);
    await db.as(owner, "update tournaments set status = 'finalizado' where id = $1", [tournament]);
    // Desde una pantalla sin recargar tampoco se arma otra.
    await expect(arm(4, 1, [seats.ana, seats.beto, seats.carla])).rejects.toThrow('is finished');
    await db.as(owner, 'delete from rounds where tournament_id = $1 and number = 4', [tournament]);
    expect(await db.as(ana, 'select podiums from get_my_player_statistics()')).toEqual([
      { podiums: 1 },
    ]);
  });

  it('lo dicen Explorar y las últimas partidas', async () => {
    expect(await db.as(ana, 'select free_tables from get_my_recent_results(1)')).toEqual([
      { free_tables: true },
    ]);
    await db.as(owner, "update tournaments set status = 'activo' where id = $1", [tournament]);
    const [{ items }] = await db.as<{ items: { freeTables: boolean }[] }>(
      ana,
      'select list_public_tournaments() as items',
    );
    expect(items).toMatchObject([{ freeTables: true }]);
  });
});
