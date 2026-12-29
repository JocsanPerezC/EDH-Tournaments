import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { standings } from '@/domain/scoring';
import { TIE_BREAKERS } from '@/domain/tieBreakers';
import type { Tournament } from '@/domain/types';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let owner: string;
let other: string;
let player: string;
beforeAll(async () => {
  db = await createDatabase();
  owner = await db.account('organizer');
  other = await db.account('organizer');
  player = await db.account('player');
});
afterAll(() => db.close());

async function createTournament(isPublic = true, maxPlayers = 16) {
  const id = randomUUID();
  await db.as(
    owner,
    `insert into tournaments(id, owner_id, name, format, planned_rounds, status, is_public, max_players)
     values ($1, $2, 'Prueba', 'Commander', 3, 'activo', $3, $4)`,
    [id, owner, isPublic, maxPlayers],
  );
  const [row] = await db.admin<{ id: string; public_slug: string }>(
    'select id, public_slug from tournaments where id = $1',
    [id],
  );
  return row;
}
const invite = async (id: string) => {
  await db.as(owner, 'select create_or_rotate_tournament_join_link($1)', [id]);
  const [{ code }] = await db.as<{ code: string }>(
    owner,
    'select get_tournament_join_code($1) as code',
    [id],
  );
  return code;
};
const join = (account: string, code: string, name: string) =>
  db.as(account, 'select join_tournament($1, $2)', [code, name]);

describe('Torneos', () => {
  it('solo quien organiza lee y cambia su torneo privado', async () => {
    const { id } = await createTournament(false);
    await db.as(owner, "insert into players(tournament_id, name) values ($1, 'Ana')", [id]);
    for (const account of [other, player, null]) {
      expect(await db.as(account, 'select id from tournaments where id = $1', [id])).toEqual([]);
      expect(await db.as(account, 'select id from players where tournament_id = $1', [id])).toEqual(
        [],
      );
      expect(
        await db.as(account, "update tournaments set name = 'X' where id = $1 returning id", [id]),
      ).toEqual([]);
      await db.as(account, 'delete from tournaments where id = $1', [id]);
      await expect(
        db.as(account, "insert into players(tournament_id, name) values ($1, 'Intruso')", [id]),
      ).rejects.toThrow('row-level security');
    }
    expect(await db.as(owner, 'select name from tournaments where id = $1', [id])).toEqual([
      { name: 'Prueba' },
    ]);
  });

  it('el enlace público respeta la visibilidad', async () => {
    const slug = async (isPublic: boolean) => (await createTournament(isPublic)).public_slug;
    const open = async (value: string) =>
      (await db.as<{ t: unknown }>(null, 'select get_public_tournament($1) as t', [value]))[0].t;
    expect(await open(await slug(true))).toMatchObject({ name: 'Prueba' });
    expect(await open(await slug(false))).toBeNull();
  });

  it('un jugador no puede crear torneos ni crearlos a nombre de otra cuenta', async () => {
    for (const [actor, target] of [
      [player, player],
      [other, owner],
    ])
      await expect(
        db.as(
          actor,
          "insert into tournaments(owner_id, name, format, planned_rounds) values ($1, 'X', 'Commander', 3)",
          [target],
        ),
      ).rejects.toThrow('row-level security');
  });

  it('se limita a 10 torneos por cuenta', async () => {
    const busy = await db.account('organizer');
    const create = () =>
      db.as(
        busy,
        "insert into tournaments(owner_id, name, format, planned_rounds) values ($1, 'X', 'Commander', 3)",
        [busy],
      );
    for (let index = 0; index < 10; index += 1) await create();
    await expect(create()).rejects.toThrow('máximo de 10');
  });
});

describe('Torneos en Explorar', () => {
  // Cada cuenta organiza hasta 10 torneos: desde aquí, otra.
  beforeAll(async () => {
    owner = await db.account('organizer');
  });

  type Listed = { id: string; players: number; place: { name: string } | null };
  const explore = async (account = player) =>
    (await db.as<{ items: Listed[] }>(account, 'select list_public_tournaments() as items'))[0]
      .items;
  const find = async (id: string) => (await explore()).find((item) => item.id === id);
  const list = (account: string, id: string, listed = true) =>
    db.as(account, 'update tournaments set listed = $2 where id = $1 returning id', [id, listed]);

  it('nace privado: no sale en Explorar, pero su enlace y su código funcionan', async () => {
    const { id, public_slug } = await createTournament();
    expect(await find(id)).toBeUndefined();
    const [{ t }] = await db.as(null, 'select get_public_tournament($1) as t', [public_slug]);
    expect(t).toMatchObject({ name: 'Prueba' });
    await join(await db.account('player'), await invite(id), 'Ana');
    expect(await find(id)).toBeUndefined();
  });

  it('solo quien organiza lo publica, y sale mientras esté activo', async () => {
    const { id } = await createTournament();
    for (const account of [other, player]) expect(await list(account, id)).toEqual([]);
    expect(await find(id)).toBeUndefined();
    await list(owner, id);
    await db.as(owner, "insert into players(tournament_id, name) values ($1, 'Ana')", [id]);
    expect(await find(id)).toMatchObject({ players: 1, place: null });
    await db.admin("update tournaments set status = 'finalizado' where id = $1", [id]);
    expect(await find(id)).toBeUndefined();
  });

  it('solo lo consultan cuentas de jugador y no salen los de una cuenta suspendida', async () => {
    const suspended = await db.account('organizer');
    const [{ id }] = await db.admin<{ id: string }>(
      `insert into tournaments(owner_id, name, format, planned_rounds, status, is_public, listed)
       values ($1, 'X', 'Commander', 3, 'activo', true, true) returning id`,
      [suspended],
    );
    expect(await find(id)).toBeDefined();
    expect(await explore(other)).toEqual([]);
    await expect(db.as(null, 'select list_public_tournaments()')).rejects.toThrow(
      'permission denied',
    );
    await db.admin('update profiles set suspended_at = now() where id = $1', [suspended]);
    expect(await find(id)).toBeUndefined();
  });

  it('dice la sede solo si es pública, y su página solo muestra los torneos públicos', async () => {
    const [{ id: venue }] = await db.as<{ id: string }>(
      owner,
      "insert into venues(name, country, province, canton) values ('Casa', 'CR', 'Alajuela', 'San Carlos') returning id",
    );
    const { id } = await createTournament();
    await db.as(owner, 'update tournaments set venue_id = $2 where id = $1', [id, venue]);
    const inVenue = async () => {
      const [{ page }] = await db.as<{ page: { tournaments: { id: string }[] } }>(
        null,
        'select get_public_venue($1) as page',
        [venue],
      );
      return page.tournaments.map((item) => item.id);
    };
    await list(owner, id);
    expect((await find(id))?.place).toBeNull();
    await db.as(owner, 'update venues set is_public = true where id = $1', [venue]);
    expect((await find(id))?.place).toMatchObject({ name: 'Casa' });
    expect(await inVenue()).toEqual([id]);
    await list(owner, id, false);
    expect(await inVenue()).toEqual([]);
  });
});

describe('Foto de los ganadores', () => {
  beforeAll(async () => {
    owner = await db.account('organizer');
  });
  const save = async (account: string | null, id: string, path: string | null) =>
    (
      await db.as<{ previous: string | null }>(
        account,
        'select set_tournament_winners_image($1, $2) as previous',
        [id, path],
      )
    )[0].previous;

  it('la cambia y la quita quien organiza, sin tocar la foto del torneo', async () => {
    const { id, public_slug } = await createTournament();
    const [cover, first, second] = [0, 1, 2].map(() => `${id}/${randomUUID()}`);
    await db.as(owner, 'select set_tournament_image($1, $2)', [id, cover]);
    expect(await save(owner, id, first)).toBeNull();
    expect(await save(owner, id, second)).toBe(first);
    const open = async () =>
      (await db.as<{ t: unknown }>(null, 'select get_public_tournament($1) as t', [public_slug]))[0]
        .t;
    expect(await open()).toMatchObject({ imagePath: cover, winnersImagePath: second });
    expect(await save(owner, id, null)).toBe(second);
    expect(await open()).toMatchObject({ imagePath: cover, winnersImagePath: null });
  });

  it('nadie más puede, ni usar un archivo de otra carpeta', async () => {
    const { id } = await createTournament();
    const path = `${id}/${randomUUID()}`;
    for (const account of [other, player])
      await expect(save(account, id, path)).rejects.toThrow('tournament_forbidden');
    await expect(save(null, id, path)).rejects.toThrow('permission denied');
    await expect(save(owner, id, `${randomUUID()}/${randomUUID()}`)).rejects.toThrow(
      'winners_image_path_check',
    );
  });

  it('queda registrado si la quita la superadministración', async () => {
    const { id } = await createTournament();
    const path = `${id}/${randomUUID()}`;
    await save(owner, id, path);
    const admin = await db.account('super_admin');
    expect(await save(admin, id, null)).toBe(path);
    expect(
      await db.admin(
        "select actor_id from admin_audit_log where action = 'tournament.image_changed' and target_id = $1",
        [id],
      ),
    ).toEqual([{ actor_id: admin }]);
  });
});

describe('Inscripción con código', () => {
  it('inscribe una sola vez a la cuenta de la sesión', async () => {
    const { id } = await createTournament(false);
    const code = await invite(id);
    await join(player, code.toLowerCase(), 'Ana');
    await join(player, code, 'Ana otra vez');
    // El nombre es siempre el apodo de la cuenta, no el que mande el navegador.
    const [{ nickname }] = await db.as(player, 'select nickname from profiles');
    expect(
      await db.admin('select name, profile_id from players where tournament_id = $1', [id]),
    ).toEqual([{ name: nickname, profile_id: player }]);
  });

  it('exige cuenta de jugador, un código vigente y cupo', async () => {
    const { id } = await createTournament(true, 3);
    const code = await invite(id);
    await expect(join(other, code, 'Organiza')).rejects.toThrow('Only player accounts');
    await expect(db.as(null, "select join_tournament($1, 'X')", [code])).rejects.toThrow(
      'permission denied',
    );
    await db.as(
      owner,
      "insert into players(tournament_id, name) values ($1, 'A'), ($1, 'B'), ($1, 'C')",
      [id],
    );
    await expect(join(player, code, 'Tarde')).rejects.toThrow('full');
    await db.as(owner, 'select revoke_tournament_join_link($1)', [id]);
    await expect(join(player, code, 'Tarde')).rejects.toThrow('unavailable');
  });

  it('nadie más ve ni genera la invitación', async () => {
    const { id } = await createTournament();
    await invite(id);
    expect(await db.as(other, 'select * from tournament_join_links')).toEqual([]);
    await expect(
      db.as(other, 'select create_or_rotate_tournament_join_link($1)', [id]),
    ).rejects.toThrow('cannot manage');
  });
});

describe('Clasificación', () => {
  // `standings` (la app) y get_my_player_tournament_results (la base) repiten las mismas reglas.
  it('la base y la app dan los mismos puestos y totales, también en los desempates', async () => {
    // Azar con semilla: siempre los mismos torneos. Con pocos puntos posibles abundan los empates.
    let seed = 11;
    const random = (max: number) => {
      seed = (seed * 16807) % 2147483647;
      return seed % max;
    };
    const accounts: string[] = [];
    for (let seat = 0; seat < 8; seat += 1) accounts.push(await db.account('player'));
    const organizers = [await db.account('organizer'), await db.account('organizer')];
    const expected = new Map<string, Tournament>();
    const startedAt = '2026-12-01T20:00:00.000Z';

    for (let index = 0; index < 20; index += 1) {
      const id = randomUUID();
      const tracksKills = index % 4 !== 0;
      const tracksFirstBlood = index % 3 !== 0;
      // Los primeros, con el orden de siempre; los demás, con unos cuantos criterios al azar.
      const tieBreakers =
        index < 4
          ? undefined
          : [...TIE_BREAKERS]
              .map((item) => ({ item, order: random(1000) }))
              .sort((a, b) => a.order - b.order)
              .map(({ item }) => item)
              .slice(0, random(5));
      const players = accounts.map((account, tieBreaker) => ({
        id: randomUUID(),
        account,
        name: '',
        active: true,
        tieBreaker,
      }));
      const rounds = [1, 2, 3].map((number) => {
        const seats = players
          .map((player) => ({ id: player.id, order: random(1000) }))
          .sort((a, b) => a.order - b.order)
          .map((seat) => seat.id);
        return {
          id: randomUUID(),
          number,
          status: 'completada',
          startedAt,
          pods: [seats.slice(0, 4), seats.slice(4)].map((playerIds, table) => {
            const draw = random(4) === 0;
            const first = random(5);
            const minutes = random(4);
            return {
              id: randomUUID(),
              number: table + 1,
              playerIds,
              // A veces sin tiempo; casi siempre iguales, para que también empaten.
              finishedAt: minutes
                ? new Date(Date.parse(startedAt) + minutes * 60_000 + random(900)).toISOString()
                : undefined,
              results: playerIds.map((playerId, seat) => ({
                playerId,
                points: random(3),
                kills: random(2),
                firstBlood: seat === first,
                outcome: draw ? 'draw' : seat === 0 ? 'win' : 'loss',
              })),
            };
          }),
        };
      });
      const pods = rounds.flatMap((round) =>
        round.pods.map((pod) => ({ ...pod, round: round.id })),
      );
      await db.admin(
        `insert into tournaments(id, owner_id, name, format, planned_rounds, status, tracks_kills, tracks_first_blood)
         values ($1, $2, 'Prueba', 'Commander', 3, 'activo', $3, $4)`,
        [id, organizers[index % 2], tracksKills, tracksFirstBlood],
      );
      if (tieBreakers)
        await db.admin('update tournaments set tie_breakers = $2 where id = $1', [id, tieBreakers]);
      await db.admin(
        `insert into players(id, tournament_id, name, profile_id)
         select p.id, $1, 'x', p.account from jsonb_to_recordset($2) as p(id uuid, account uuid)`,
        [id, JSON.stringify(players)],
      );
      await db.admin(
        `insert into rounds(id, tournament_id, number, status, seed, started_at)
         select r.id, $1, r.number, 'completada', 1, r."startedAt"
         from jsonb_to_recordset($2) as r(id uuid, number int, "startedAt" timestamptz)`,
        [id, JSON.stringify(rounds)],
      );
      await db.admin(
        `insert into pods(id, round_id, number, finished_at)
         select p.id, p.round, p.number, p."finishedAt"
         from jsonb_to_recordset($1) as p(id uuid, round uuid, number int, "finishedAt" timestamptz)`,
        [JSON.stringify(pods)],
      );
      const results = JSON.stringify(
        pods.flatMap((pod) => pod.results.map((result) => ({ ...result, pod: pod.id }))),
      );
      const columns = `from jsonb_to_recordset($1)
        as r(pod uuid, "playerId" uuid, points int, kills int, "firstBlood" boolean, outcome pod_result_outcome)`;
      await db.admin(
        `insert into pod_players(pod_id, player_id) select r.pod, r."playerId" ${columns}`,
        [results],
      );
      await db.admin(
        `insert into pod_results(pod_id, player_id, points, kills, first_blood, outcome)
         select r.pod, r."playerId", r.points, r.kills, r."firstBlood", r.outcome ${columns}`,
        [results],
      );
      expected.set(id, {
        id,
        players,
        rounds,
        tracksKills,
        tracksFirstBlood,
        tieBreakers,
      } as unknown as Tournament);
    }

    for (const [seat, account] of accounts.entries()) {
      const results = await db.as<{ tournament_id: string }>(
        account,
        'select * from get_my_player_tournament_results()',
      );
      expect(results).toHaveLength(expected.size);
      for (const result of results) {
        const tournament = expected.get(result.tournament_id)!;
        const row = standings(tournament).find((r) => r.player.id === tournament.players[seat].id)!;
        expect(result).toMatchObject({
          position: row.rank,
          points: row.points,
          wins: row.wins,
          draws: row.draws,
          losses: row.losses,
          kills: row.kills,
          rounds_played: row.roundsPlayed,
          player_count: accounts.length,
        });
      }
    }
  });
});

describe('Orden de desempate', () => {
  beforeAll(async () => {
    owner = await db.account('organizer');
  });
  const read = async (slug: string) =>
    (
      await db.as<{ t: { tieBreakers: string[] } }>(null, 'select get_public_tournament($1) as t', [
        slug,
      ])
    )[0].t.tieBreakers;
  const change = (account: string, id: string, tieBreakers: string[]) =>
    db.as(account, 'update tournaments set tie_breakers = $2 where id = $1 returning id', [
      id,
      tieBreakers,
    ]);

  it('nace con el orden de siempre, lo cambia quien organiza y sale en la página pública', async () => {
    const { id, public_slug } = await createTournament();
    expect(await read(public_slug)).toEqual(['kills', 'opponents']);
    for (const account of [other, player]) expect(await change(account, id, [])).toEqual([]);
    await change(owner, id, ['time', 'firstBlood']);
    expect(await read(public_slug)).toEqual(['time', 'firstBlood']);
    await change(owner, id, []);
    expect(await read(public_slug)).toEqual([]);
    await expect(change(owner, id, ['otro'])).rejects.toThrow('tournaments_tie_breakers_check');
  });

  it('una versión anterior de la app no lo borra al guardar', async () => {
    const { id, public_slug } = await createTournament();
    await change(owner, id, ['time']);
    const snapshot = {
      id,
      name: 'Prueba',
      format: 'Commander',
      plannedRounds: 3,
      status: 'activo',
    };
    const save = (value: object) =>
      db.as(owner, 'select save_tournament_snapshot($1)', [JSON.stringify(value)]);
    await save(snapshot);
    expect(await read(public_slug)).toEqual(['time']);
    await save({ ...snapshot, tieBreakers: ['opponents', 'time'] });
    expect(await read(public_slug)).toEqual(['opponents', 'time']);
  });
});

describe('Foto del torneo', () => {
  const setImage = (account: string | null, id: string, path: string | null) =>
    db
      .as<{ previous: string | null }>(account, 'select set_tournament_image($1, $2) as previous', [
        id,
        path,
      ])
      .then(([row]) => row.previous);
  const upload = (account: string, path: string) =>
    db.as(
      account,
      "insert into storage.objects(bucket_id, name, owner_id) values ('tournament-images', $1, $2)",
      [path, account],
    );

  it('la cambia quien organiza, también con el torneo terminado', async () => {
    const { id, public_slug } = await createTournament();
    await db.admin("update tournaments set status = 'finalizado' where id = $1", [id]);
    const [first, second] = [`${id}/${randomUUID()}`, `${id}/${randomUUID()}`];
    await upload(owner, first);
    expect(await setImage(owner, id, first)).toBeNull();
    expect(await setImage(owner, id, second)).toBe(first);
    const [{ snapshot }] = await db.as<{ snapshot: { imagePath: string } }>(
      null,
      'select get_public_tournament($1) as snapshot',
      [public_slug],
    );
    expect(snapshot.imagePath).toBe(second);
    expect(await setImage(owner, id, null)).toBe(second);
  });

  it('no la cambia otra cuenta ni acepta la imagen de otro torneo', async () => {
    const { id } = await createTournament();
    const foreign = (await createTournament()).id;
    for (const account of [other, player]) {
      await expect(setImage(account, id, null)).rejects.toThrow('tournament_forbidden');
      await expect(upload(account, `${id}/${randomUUID()}`)).rejects.toThrow('row-level security');
    }
    await expect(setImage(null, id, null)).rejects.toThrow('permission denied');
    await expect(setImage(owner, id, `${foreign}/${randomUUID()}`)).rejects.toThrow(
      'tournaments_image_path_check',
    );
  });

  it('un superadministrador la quita, borra el archivo y queda registrado', async () => {
    const root = await db.account('super_admin');
    const { id } = await createTournament();
    const path = `${id}/${randomUUID()}`;
    await upload(owner, path);
    await setImage(owner, id, path);
    expect(await setImage(root, id, null)).toBe(path);
    const remove = (account: string) =>
      db.as(account, 'delete from storage.objects where name = $1 returning name', [path]);
    expect(await remove(other)).toEqual([]);
    expect(await remove(root)).toEqual([{ name: path }]);
    expect(
      await db.admin(
        "select actor_id from admin_audit_log where action = 'tournament.image_changed' and target_id = $1",
        [id],
      ),
    ).toEqual([{ actor_id: root }]);
  });
});
