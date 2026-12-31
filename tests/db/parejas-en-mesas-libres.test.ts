import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FREE_TABLES_ROUNDS } from '@/domain/freeTables';
import { withPartnersTogether } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let owner: string;
let ana: string;
let tournament: string;
let slug: string;
const names = ['ana', 'beto', 'carla', 'dani', 'eva', 'fabi', 'gus'] as const;
type Name = (typeof names)[number];
const seats = Object.fromEntries(names.map((name) => [name, randomUUID()])) as Record<Name, string>;
let number = 0;

/** Arma una mesa como la web: su ronda ya en juego, el pod y todos sus asientos juntos. */
async function arm(players: Name[]) {
  const [round, pod] = [randomUUID(), randomUUID()];
  await db.as(
    owner,
    `insert into rounds(id, tournament_id, number, status, seed, started_at)
     values ($1, $2, $3, 'activa', 1, now())`,
    [round, tournament, ++number],
  );
  await db.as(owner, 'insert into pods(id, round_id, number) values ($1, $2, 1)', [pod, round]);
  try {
    await db.as(
      owner,
      'insert into pod_players(pod_id, player_id) select $1, unnest($2::uuid[]) returning pod_id',
      [pod, players.map((name) => seats[name])],
    );
  } catch (error) {
    // Como la web: si no se pudo sentar a todos, la mesa se borra.
    await db.as(owner, 'delete from rounds where id = $1', [round]);
    throw error;
  }
  return { round, pod };
}
async function finish({ round, pod }: { round: string; pod: string }, winners: Name[]) {
  await db.as(
    owner,
    `insert into pod_results(pod_id, player_id, points, kills, outcome)
     select seat.pod_id, seat.player_id, case when seat.player_id = any ($2::uuid[]) then 3 else 0 end, 0,
       (case when seat.player_id = any ($2::uuid[]) then 'win' else 'loss' end)::pod_result_outcome
     from pod_players seat where seat.pod_id = $1`,
    [pod, winners.map((name) => seats[name])],
  );
  await db.as(owner, "update rounds set status = 'completada', ended_at = now() where id = $1", [
    round,
  ]);
}

beforeAll(async () => {
  db = await createDatabase();
  owner = await db.account('organizer');
  ana = await db.account('player');
  [{ id: tournament, public_slug: slug }] = await db.as<{ id: string; public_slug: string }>(
    owner,
    `insert into tournaments(owner_id, name, status, is_public, format, fixed_pairs, free_tables, planned_rounds)
     values ($1, 'Duelos', 'activo', true, 'Dual Commander', true, true, ${FREE_TABLES_ROUNDS})
     returning id, public_slug`,
    [owner],
  );
  for (const [index, name] of names.entries())
    await db.admin(
      `insert into players(id, tournament_id, name, profile_id, tie_breaker)
       values ($1, $2, $3, $4, $5)`,
      [seats[name], tournament, name, name === 'ana' ? ana : null, index],
    );
  const pairs = [randomUUID(), randomUUID(), randomUUID()];
  await db.as(owner, 'select save_player_pairs($1, $2)', [
    tournament,
    JSON.stringify(
      names
        .slice(0, 6)
        .map((name, index) => ({ player: seats[name], pair: pairs[Math.floor(index / 2)] })),
    ),
  ]);
});
afterAll(() => db.close());

describe('Parejas fijas en mesas libres', () => {
  it('siguen siendo solo de Dual Commander', async () => {
    await expect(
      db.as(owner, "update tournaments set format = 'Commander' where id = $1", [tournament]),
    ).rejects.toThrow('tournaments_fixed_pairs_check');
  });

  it('una mesa son dos parejas completas', async () => {
    await expect(arm(['ana', 'beto', 'carla', 'eva'])).rejects.toThrow('two pairs');
    await expect(arm(['ana', 'beto', 'gus'])).rejects.toThrow('two pairs');
    await expect(arm(['ana', 'beto'])).rejects.toThrow('two pairs');
    await expect(arm([...names.slice(0, 6)])).rejects.toThrow('two pairs');
    const table = await arm(['carla', 'ana', 'dani', 'beto']);
    await expect(arm(['ana', 'beto', 'eva', 'fabi'])).rejects.toThrow('already seated');

    // Life Counter recibe a Ana junto a su pareja.
    const [{ value }] = await db.as<{
      value: { freeTables: boolean; fixedPairs: boolean; table: { playerIds: string[] } };
    }>(ana, 'select get_my_tournament_table($1) as value', [tournament]);
    expect(value).toMatchObject({ freeTables: true, fixedPairs: true });
    expect(value.table.playerIds.slice(0, 2).sort()).toEqual([seats.ana, seats.beto].sort());
    await finish(table, ['ana', 'beto']);
    await finish(await arm(['eva', 'fabi', 'ana', 'beto']), ['eva', 'fabi']);
  });

  it('el puesto es por pareja y solo por puntos, igual que en la web', async () => {
    const [{ value }] = await db.as<{ value: Tournament }>(
      null,
      'select get_public_tournament($1) as value',
      [slug],
    );
    const rows = standings(withPartnersTogether(value));
    expect(rows.filter((row) => row.points === 3).map((row) => row.rank)).toEqual([1, 1]);
    const [mine] = await db.as(ana, 'select * from get_my_player_tournament_results()');
    expect(mine).toMatchObject({ position: 1, points: 3, rounds_played: 2 });
    expect(mine.player_count).toBe(rows.length);
  });

  it('aplicar la migración dos veces no cambia nada', async () => {
    const file = db.files.find((name) => name.endsWith('_parejas_en_mesas_libres.sql'))!;
    await db.exec(
      readFileSync(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'),
    );
    await expect(arm(['ana', 'beto', 'carla'])).rejects.toThrow('two pairs');
    await finish(await arm(['ana', 'beto', 'carla', 'dani']), ['carla', 'dani']);
  });
});
