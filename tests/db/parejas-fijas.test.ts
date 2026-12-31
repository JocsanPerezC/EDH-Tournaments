import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { byePoints, restedPods, withPartnersTogether } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let owner: string;
let ana: string;
let tournament: string;
let slug: string;
const names = ['ana', 'beto', 'carla', 'dani', 'eva', 'fabi'] as const;
type Name = (typeof names)[number];
const seats = Object.fromEntries(names.map((name) => [name, randomUUID()])) as Record<Name, string>;
const pairs = [randomUUID(), randomUUID(), randomUUID()];

const create = (columns: string, values: string) =>
  db.as(
    owner,
    `insert into tournaments(owner_id, name, status, is_public, planned_rounds, tracks_kills, ${columns})
     values ($1, 'Dual', 'activo', true, 2, true, ${values}) returning id, public_slug`,
    [owner],
  );
const save = (account: string, items: { player: string; pair: string | null }[]) =>
  db.as(account, 'select save_player_pairs($1, $2)', [tournament, JSON.stringify(items)]);
async function round(number: number, tables: Name[][], startedAt = 'now()') {
  const id = randomUUID();
  await db.as(
    owner,
    `insert into rounds(id, tournament_id, number, status, seed, started_at)
     values ($1, $2, $3, 'activa', 1, ${startedAt})`,
    [id, tournament, number],
  );
  const pods = [];
  for (const [index, table] of tables.entries()) {
    const pod = randomUUID();
    await db.as(owner, 'insert into pods(id, round_id, number) values ($1, $2, $3)', [
      pod,
      id,
      index + 1,
    ]);
    await db.as(
      owner,
      'insert into pod_players(pod_id, player_id) select $1, unnest($2::uuid[]) returning pod_id',
      [pod, table.map((name) => seats[name])],
    );
    pods.push(pod);
  }
  return { id, pods };
}
const result = (pod: string, name: Name, points: number, kills: number, outcome: string) =>
  db.as(
    owner,
    `insert into pod_results(pod_id, player_id, points, kills, outcome)
     values ($1, $2, $3, $4, $5)`,
    [pod, seats[name], points, kills, outcome],
  );
const read = async () => {
  const [{ value }] = await db.as<{ value: Tournament }>(
    null,
    'select get_public_tournament($1) as value',
    [slug],
  );
  return withPartnersTogether(value);
};
const table = async () =>
  (
    await db.as<{ value: { fixedPairs: boolean; table: { playerIds: string[] } | null } }>(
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
    'format, fixed_pairs',
    "'Dual Commander', true",
  )) as { id: string; public_slug: string }[];
  for (const [index, name] of names.entries())
    await db.admin(
      `insert into players(id, tournament_id, name, profile_id, tie_breaker)
       values ($1, $2, $3, $4, $5)`,
      [seats[name], tournament, name, name === 'ana' ? ana : null, index],
    );
});
afterAll(() => db.close());

describe('Parejas fijas', () => {
  it('son solo de Dual Commander y por rondas', async () => {
    await expect(create('format, fixed_pairs', "'Commander', true")).rejects.toThrow(
      'tournaments_fixed_pairs_check',
    );
    const [{ id }] = await create('format', "'Dual Commander'");
    expect(
      await db.as(owner, 'select fixed_pairs from tournaments where id = $1', [id as string]),
    ).toEqual([{ fixed_pairs: false }]);
    // Sin parejas fijas no se le puede poner una a nadie.
    await expect(
      db.as(owner, "insert into players(tournament_id, name, pair_id) values ($1, 'X', $2)", [
        id as string,
        randomUUID(),
      ]),
    ).rejects.toThrow('no fixed pairs');
  });

  it('las arma quien organiza, y nunca son tres', async () => {
    const other = await db.account('organizer');
    const all = names.map((name, index) => ({
      player: seats[name],
      pair: pairs[Math.floor(index / 2)],
    }));
    await save(other, all);
    expect(
      await db.admin('select from players where tournament_id = $1 and pair_id is not null', [
        tournament,
      ]),
    ).toEqual([]);
    await expect(
      save(
        owner,
        (['ana', 'beto', 'carla'] as const).map((name) => ({
          player: seats[name],
          pair: pairs[0],
        })),
      ),
    ).rejects.toThrow('two players');
    await save(owner, all);
    // Antes de jugar se separan y se vuelven a armar.
    await save(owner, [
      { player: seats.ana, pair: null },
      { player: seats.beto, pair: null },
    ]);
    await save(owner, all.slice(0, 2));
  });

  it('quien descansa recibe lo que valió ganar, y no está en una mesa', async () => {
    const first = await round(1, [
      ['ana', 'carla', 'beto', 'dani'],
      ['eva', 'fabi'],
    ]);
    const mine = await table();
    expect(mine.fixedPairs).toBe(true);
    // Life Counter recibe primero a quien pregunta y a su pareja.
    const seated = mine.table!.playerIds;
    expect(seated.slice(0, 2).sort()).toEqual([seats.ana, seats.beto].sort());
    await result(first.pods[0], 'ana', 4, 2, 'win');
    await result(first.pods[0], 'beto', 4, 0, 'win');
    await result(first.pods[0], 'carla', 0, 0, 'loss');
    await result(first.pods[0], 'dani', 0, 1, 'loss');
    const current = await read();
    for (const pod of restedPods(current, current.rounds[0]))
      for (const { playerId, points } of pod.results!)
        await result(pod.id, playerId === seats.eva ? 'eva' : 'fabi', points, 0, 'win');
    await db.as(owner, "update rounds set status = 'completada', ended_at = now() where id = $1", [
      first.id,
    ]);
    expect((await read()).rounds[0].pods[1].results).toMatchObject([
      { points: 4, outcome: 'win' },
      { points: 4, outcome: 'win' },
    ]);
  });

  it('una pareja que ya jugó no se separa', async () => {
    await expect(save(owner, [{ player: seats.ana, pair: null }])).rejects.toThrow(
      'already played',
    );
  });

  it('una ronda que se cierra sola le da la misma victoria', async () => {
    const second = await round(2, [
      ['carla', 'dani', 'eva', 'fabi'],
      ['ana', 'beto'],
    ]);
    expect((await table()).table).toBeNull();
    const [open] = (await read()).rounds.slice(-1);
    expect(byePoints(await read(), open)).toBe(4);
    await db.admin("update rounds set started_at = now() - interval '3 days' where id = $1", [
      second.id,
    ]);
    await db.admin('select complete_expired_rounds()');
    const [closed] = (await read()).rounds.slice(-1);
    expect(closed.status).toBe('completada');
    expect(
      closed.pods.map((pod) => pod.results!.map((item) => [item.points, item.outcome])),
    ).toEqual([Array(4).fill([1, 'draw']), Array(2).fill([4, 'win'])]);
  });

  it('los puestos son por pareja, igual que en la web', async () => {
    const rows = standings(await read());
    expect(rows.map((row) => [row.player.id, row.partner?.id, row.points, row.rank])).toEqual([
      [seats.ana, seats.beto, 8, 1],
      [seats.eva, seats.fabi, 5, 2],
      [seats.carla, seats.dani, 1, 3],
    ]);
    expect(rows[0].kills).toBe(2);
    for (const name of ['ana', 'eva', 'carla'] as const) {
      const row = rows.find((item) => item.player.id === seats[name])!;
      // Quien tiene cuenta lleva su apodo: al soltarla, el nombre vuelve a ser único.
      await db.admin('update players set profile_id = null where tournament_id = $1', [tournament]);
      await db.admin('update players set name = id::text where tournament_id = $1', [tournament]);
      await db.admin('update players set profile_id = $1 where id = $2', [ana, seats[name]]);
      const [mine] = await db.as(ana, 'select * from get_my_player_tournament_results()');
      expect(mine).toMatchObject({
        position: row.rank,
        player_count: 3,
        points: row.points,
        wins: row.wins,
      });
    }
  });
});
