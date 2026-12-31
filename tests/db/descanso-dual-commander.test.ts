import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

async function round(number: number, tables: Name[][]) {
  const id = randomUUID();
  await db.as(
    owner,
    `insert into rounds(id, tournament_id, number, status, seed, started_at)
     values ($1, $2, $3, 'activa', 1, now())`,
    [id, tournament, number],
  );
  const pods: string[] = [];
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
const win = (pod: string, table: Name[], points: number) =>
  db.as(
    owner,
    `insert into pod_results(pod_id, player_id, points, kills, outcome)
     select $1, player.id, case when player.at <= 2 then $3::integer else 0 end, 0,
       (case when player.at <= 2 then 'win' else 'loss' end)::pod_result_outcome
     from unnest($2::uuid[]) with ordinality as player(id, at)`,
    [pod, table.map((name) => seats[name]), points],
  );

beforeAll(async () => {
  db = await createDatabase();
  owner = await db.account('organizer');
  ana = await db.account('player');
  [{ id: tournament, public_slug: slug }] = await db.as<{ id: string; public_slug: string }>(
    owner,
    `insert into tournaments(owner_id, name, status, is_public, planned_rounds, format, tie_breakers)
     values ($1, 'Dual', 'activo', true, 2, 'Dual Commander', array['opponents'])
     returning id, public_slug`,
    [owner],
  );
  for (const [index, name] of names.entries())
    await db.admin(
      `insert into players(id, tournament_id, name, profile_id, tie_breaker)
       values ($1, $2, $3, $4, $5)`,
      [seats[name], tournament, name, name === 'ana' ? ana : null, index],
    );
});
afterAll(() => db.close());

describe('Descanso en Dual Commander con parejas que cambian', () => {
  it('no es una mesa para Life Counter y su puesto coincide con el de la web', async () => {
    const first = await round(1, [
      ['beto', 'carla', 'dani', 'eva'],
      ['ana', 'fabi'],
    ]);
    const [{ value: mine }] = await db.as<{ value: { table: unknown } }>(
      ana,
      'select get_my_tournament_table($1) as value',
      [tournament],
    );
    expect(mine.table).toBeNull();
    await win(first.pods[0], ['beto', 'carla', 'dani', 'eva'], 3);
    await win(first.pods[1], ['ana', 'fabi'], 3);
    await db.as(owner, "update rounds set status = 'completada', ended_at = now() where id = $1", [
      first.id,
    ]);
    const [{ value }] = await db.as<{ value: Tournament }>(
      null,
      'select get_public_tournament($1) as value',
      [slug],
    );
    const row = standings(value).find(({ player }) => player.id === seats.ana)!;
    // Beto y Carla compartieron mesa con alguien que sumó; Ana, al descansar, con nadie.
    expect(row).toMatchObject({ rank: 3, points: 3, opponentStrength: 0 });
    const [result] = await db.as(ana, 'select * from get_my_player_tournament_results()');
    expect(result).toMatchObject({ position: row.rank, points: 3, wins: 1 });
  });

  it('si la ronda se cierra sola, quien descansa recibe la victoria', async () => {
    const second = await round(2, [
      ['ana', 'fabi', 'beto', 'carla'],
      ['dani', 'eva'],
    ]);
    await db.admin("update rounds set started_at = now() - interval '3 days' where id = $1", [
      second.id,
    ]);
    await db.admin('select complete_expired_rounds()');
    expect(
      await db.admin(
        `select pod_id = $2 as rests, outcome::text, points from pod_results
         where pod_id = any ($1) group by 1, 2, 3 order by 1`,
        [second.pods, second.pods[1]],
      ),
    ).toEqual([
      { rests: false, outcome: 'draw', points: 1 },
      { rests: true, outcome: 'win', points: 3 },
    ]);
  });
});
