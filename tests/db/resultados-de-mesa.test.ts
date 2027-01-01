import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase } from './database.ts';

type Report = {
  podId: string;
  reporter: string;
  reportedAt: string;
  finishedAt: string;
  corrected: boolean;
  status: string;
  results: Record<string, unknown>[];
};
type Table = {
  me: string;
  winMethods: string[];
  players: { id: string; name: string; hasAccount: boolean }[];
  table: null | {
    podId: string;
    round: number;
    number: number;
    playerIds: string[];
    saved: boolean;
    reported: boolean;
  };
};

let db: Awaited<ReturnType<typeof createDatabase>>;
let organizer: string;
let otherOrganizer: string;
let ana: string;
let beto: string;
let outsider: string;
beforeAll(async () => {
  db = await createDatabase();
  otherOrganizer = await db.account('organizer');
  ana = await db.account('player');
  beto = await db.account('player');
  outsider = await db.account('player');
});
afterAll(() => db.close());

const call = async <T>(account: string | null, sql: string, params: unknown[] = []) =>
  (await db.as<{ value: T }>(account, `select ${sql} as value`, params))[0].value;

let tournament: string;
let round: string;
let pod: string;
/** Ana y Beto tienen cuenta; Carla no. */
let seats: { ana: string; beto: string; carla: string };
/** Una inscripción con cuenta lleva el apodo de esa cuenta. */
const nickname = async (account: string) =>
  (
    await db.admin<{ nickname: string }>('select nickname from profiles where id = $1', [account])
  )[0].nickname;

// Cada prueba empieza con un torneo privado y su mesa 1 en juego.
beforeEach(async () => {
  organizer = await db.account('organizer'); // Cada cuenta organiza hasta 50 torneos.
  [tournament, round, pod] = [randomUUID(), randomUUID(), randomUUID()];
  seats = { ana: randomUUID(), beto: randomUUID(), carla: randomUUID() };
  await db.admin(
    `insert into tournaments(id, owner_id, name, format, planned_rounds, status, is_public,
       tracks_kills, tracks_first_blood, tracks_win_method, win_methods)
     values ($1, $2, 'Liga', 'Commander', 3, 'activo', false, true, true, true, '{combat,combo}')`,
    [tournament, organizer],
  );
  for (const [id, name, account] of [
    [seats.ana, 'Ana', ana],
    [seats.beto, 'Beto', beto],
    [seats.carla, 'Carla', null],
  ])
    await db.admin(
      'insert into players(id, tournament_id, name, profile_id) values ($1, $2, $3, $4)',
      [id, tournament, name, account],
    );
  await db.admin(
    `insert into rounds(id, tournament_id, number, status, seed, started_at)
     values ($1, $2, 1, 'activa', 1, now() - interval '1 hour')`,
    [round, tournament],
  );
  await db.admin('insert into pods(id, round_id, number) values ($1, $2, 1)', [pod, round]);
  for (const id of Object.values(seats))
    await db.admin('insert into pod_players(pod_id, player_id) values ($1, $2)', [pod, id]);
});

const results = (winner = seats.ana, extra: Record<string, unknown> = {}) =>
  Object.values(seats).map((playerId) => ({
    playerId,
    points: playerId === winner ? 3 : 1,
    kills: playerId === winner ? 2 : 0,
    firstBlood: playerId === winner,
    outcome: playerId === winner ? 'win' : 'loss',
    winMethod: playerId === winner ? 'combo' : null,
    ...extra,
  }));
const summary = () => ({
  first: seats.ana,
  players: [
    { id: seats.ana, mulligans: 1, time: 600 },
    { id: seats.beto, mulligans: 2, time: 300, out: 'commander' },
    { id: seats.carla, mulligans: 0, time: 200, out: 'life' },
  ],
});
const send = (
  account: string | null,
  value: unknown = results(),
  finishedAt: string | null = null,
  details: unknown = summary(),
) =>
  call<string>(account, 'send_table_report($1, $2, $3, $4)', [
    pod,
    JSON.stringify(value),
    finishedAt,
    details === null ? null : JSON.stringify(details),
  ]);
const reports = (account: string | null = organizer) =>
  call<Report[]>(account, 'get_table_reports($1)', [tournament]);
const review = (account: string | null, status: string, reportedAt: string) =>
  call<boolean>(account, 'review_table_report($1, $2, $3)', [pod, status, reportedAt]);
const myTable = (account: string | null) =>
  call<Table | null>(account, 'get_my_tournament_table($1)', [tournament]);
/** Lo que hace la web al guardar la mesa. */
const saveTable = (winner = seats.ana) =>
  Promise.all(
    results(winner).map((r) =>
      db.as(
        organizer,
        `insert into pod_results(pod_id, player_id, points, kills, outcome)
         values ($1, $2, $3, $4, $5::pod_result_outcome)`,
        [pod, r.playerId, r.points, r.kills, r.outcome],
      ),
    ),
  );

describe('Mi mesa del torneo', () => {
  it('una inscripción ve los participantes y su mesa, también si el torneo es privado', async () => {
    const mine = await myTable(ana);
    expect(mine).toMatchObject({
      name: 'Liga',
      me: seats.ana,
      tracksKills: true,
      tracksFirstBlood: true,
      winMethods: ['combat', 'combo'],
      table: { podId: pod, round: 1, number: 1, saved: false, reported: false },
    });
    expect(mine!.players.map((player) => [player.name, player.hasAccount])).toEqual(
      expect.arrayContaining([
        [await nickname(ana), true],
        [await nickname(beto), true],
        ['Carla', false],
      ]),
    );
    expect(mine!.players).toHaveLength(3);
    expect([...mine!.table!.playerIds].sort()).toEqual(Object.values(seats).sort());
    // No sale ningún identificador de cuenta.
    for (const account of [ana, beto, organizer])
      expect(JSON.stringify(mine)).not.toContain(account);
  });

  it('sin inscripción no devuelve nada, y sin cuenta de jugador no se puede pedir', async () => {
    expect(await myTable(outsider)).toBeNull();
    await expect(myTable(organizer)).rejects.toThrow('Player account required');
    await expect(myTable(null)).rejects.toThrow('permission denied');
  });

  it('no hay mesa mientras la ronda no esté en juego', async () => {
    for (const status of ['borrador', 'completada']) {
      await db.admin(`update rounds set status = '${status}' where id = $1`, [round]);
      expect((await myTable(ana))!.table).toBeNull();
    }
    await db.admin("update tournaments set status = 'finalizado' where id = $1", [tournament]);
    expect(await myTable(ana)).toBeNull();
  });
});

describe('Enviar el resultado', () => {
  it('llega a quien organiza y no toca la clasificación', async () => {
    expect(await send(ana)).toBe('sent');
    const [report, ...rest] = await reports();
    expect(rest).toEqual([]);
    expect(report).toMatchObject({
      podId: pod,
      reporter: await nickname(ana),
      status: 'pending',
      corrected: false,
    });
    const byId = (list: Record<string, unknown>[]) =>
      [...list].sort((a, b) => String(a.playerId).localeCompare(String(b.playerId)));
    expect(byId(report.results)).toEqual(byId(results()));
    expect(await db.admin('select * from pod_results where pod_id = $1', [pod])).toEqual([]);
    expect((await myTable(beto))!.table).toMatchObject({ reported: true, saved: false });
  });

  it('solo lo envía alguien con cuenta sentado en esa mesa', async () => {
    expect(await send(outsider)).toBe('not_yours');
    await db.admin('delete from pod_players where player_id = $1', [seats.beto]);
    expect(await send(beto)).toBe('not_yours');
    await expect(send(organizer)).rejects.toThrow('Player account required');
    await expect(send(null)).rejects.toThrow('permission denied');
    await db.admin('update profiles set suspended_at = now() where id = $1', [outsider]);
    await expect(send(outsider)).rejects.toThrow('Player account required');
    await db.admin('update profiles set suspended_at = null where id = $1', [outsider]);
    expect(await reports()).toEqual([]);
  });

  it('se rechaza con la ronda o el torneo cerrados', async () => {
    for (const status of ['borrador', 'completada']) {
      await db.admin(`update rounds set status = '${status}' where id = $1`, [round]);
      expect(await send(ana)).toBe('closed');
    }
    await db.admin("update rounds set status = 'activa' where id = $1", [round]);
    await db.admin("update tournaments set status = 'finalizado' where id = $1", [tournament]);
    expect(await send(ana)).toBe('closed');
  });

  it('tiene que traer a los de la mesa, uno por uno', async () => {
    const all = results();
    for (const wrong of [
      all.slice(1),
      [...all, all[0]],
      [all[0], all[0], all[1]],
      [...all.slice(1), { ...all[0], playerId: randomUUID() }],
      [...all.slice(1), { ...all[0], playerId: 'x' }],
    ])
      expect(await send(ana, wrong)).toBe('table_changed');
  });

  it('rechaza lo que no se podría guardar', async () => {
    const [first, ...others] = results();
    for (const wrong of [
      null,
      { a: 1 },
      [{ ...first, points: -1 }, ...others],
      [{ ...first, points: '3.5' }, ...others],
      [{ ...first, points: null }, ...others],
      [{ ...first, kills: 3 }, ...others],
      [{ ...first, outcome: 'ganó' }, ...others],
      [{ ...first, outcome: 'draw' }, ...others],
      results(seats.ana, { outcome: 'loss' }),
      results(seats.ana, { outcome: 'win' }),
      results(seats.ana, { firstBlood: true }),
    ])
      expect(await send(ana, wrong), JSON.stringify(wrong)).toBe('invalid');
    expect(await reports()).toEqual([]);
  });

  it('acepta un empate, equipos y solo guarda lo que el torneo registra', async () => {
    expect(await send(ana, results('', { outcome: 'draw' }))).toBe('sent');
    const pair = results().map((r) => ({
      ...r,
      outcome: r.playerId === seats.carla ? 'loss' : 'win',
      winMethod: 'poison',
    }));
    expect(await send(ana, pair)).toBe('updated');
    expect((await reports())[0].results.map((r) => r.winMethod)).toEqual([null, null, null]);
    await db.admin(
      'update tournaments set tracks_kills = false, tracks_first_blood = false, tracks_win_method = false where id = $1',
      [tournament],
    );
    expect(await send(ana)).toBe('updated');
    for (const r of (await reports())[0].results)
      expect(r).toMatchObject({ kills: 0, firstBlood: false, winMethod: null });
  });

  it('la hora queda entre el inicio de la ronda y ahora', async () => {
    const minutesAgo = async () => {
      const [report] = await reports();
      return Math.round((Date.now() - Date.parse(report.finishedAt)) / 60_000);
    };
    const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    await send(ana, results(seats.ana), at(-10));
    expect(await minutesAgo()).toBe(10);
    await send(ana, results(seats.beto), at(500));
    expect(await minutesAgo()).toBe(0);
    await send(ana, results(seats.ana), at(-500));
    expect(await minutesAgo()).toBe(60);
  });

  it('un resumen enorme o raro no detiene el resultado', async () => {
    expect(await send(ana, results(), null, { x: 'a'.repeat(20_000) })).toBe('sent');
    expect(await send(ana, results(), null, [1])).toBe('updated');
    expect(await db.admin('select summary from pod_reports where pod_id = $1', [pod])).toEqual([
      { summary: null },
    ]);
  });

  it('repetir lo mismo no es corregir; otro resultado sí, y cuenta el último', async () => {
    await send(ana);
    const [first] = await reports();
    expect(await send(beto)).toBe('updated');
    expect((await reports())[0]).toMatchObject({
      corrected: false,
      reportedAt: first.reportedAt,
    });
    expect(await send(beto, results(seats.beto))).toBe('updated');
    const [last] = await reports();
    expect(last).toMatchObject({ corrected: true, reporter: await nickname(beto) });
    expect(last.reportedAt).not.toBe(first.reportedAt);
  });
});

describe('Revisar lo que envió la mesa', () => {
  it('solo lo ve y lo revisa quien organiza', async () => {
    await send(ana);
    const [{ reportedAt }] = await reports();
    for (const account of [ana, outsider, otherOrganizer]) {
      await expect(reports(account)).rejects.toThrow('Not authorized');
      await expect(review(account, 'discarded', reportedAt)).rejects.toThrow('Not authorized');
    }
    await expect(reports(null)).rejects.toThrow('permission denied');
    expect(await reports(await db.account('super_admin'))).toHaveLength(1);
    await expect(review(organizer, 'pending', reportedAt)).rejects.toThrow('Invalid status');
    for (const account of [ana, organizer, null])
      await expect(db.as(account, 'select * from pod_reports')).rejects.toThrow(
        'permission denied',
      );
  });

  it('descartado deja de salir, y la mesa puede enviar otro', async () => {
    await send(ana);
    const [{ reportedAt }] = await reports();
    expect(await review(organizer, 'discarded', reportedAt)).toBe(true);
    expect(await reports()).toEqual([]);
    expect((await myTable(ana))!.table!.reported).toBe(false);
    expect(await send(ana)).toBe('sent');
    expect(await reports()).toMatchObject([{ status: 'pending', corrected: false }]);
  });

  it('si la mesa corrige mientras se revisa, no se marca el envío nuevo', async () => {
    await send(ana);
    const [seen] = await reports();
    await send(beto, results(seats.beto));
    expect(await review(organizer, 'used', seen.reportedAt)).toBe(false);
    expect(await reports()).toMatchObject([{ status: 'pending' }]);
  });

  it('usado se queda usado al repetirlo, y vuelve a pendiente si llega otro distinto', async () => {
    await send(ana);
    await review(organizer, 'used', (await reports())[0].reportedAt);
    await send(ana);
    expect(await reports()).toMatchObject([{ status: 'used' }]);
    await send(ana, results(seats.beto));
    expect(await reports()).toMatchObject([{ status: 'pending', corrected: true }]);
  });

  it('no sale si cambió quién está en la mesa ni al terminar la ronda', async () => {
    await send(ana);
    await db.admin('delete from pod_players where pod_id = $1 and player_id = $2', [
      pod,
      seats.carla,
    ]);
    expect(await reports()).toEqual([]);
    await db.admin('insert into pod_players(pod_id, player_id) values ($1, $2)', [
      pod,
      seats.carla,
    ]);
    expect(await reports()).toHaveLength(1);
    await db.admin("update rounds set status = 'completada' where id = $1", [round]);
    expect(await reports()).toEqual([]);
  });

  it('guardar el torneo entero lo conserva, y borrar la ronda o el torneo lo borra', async () => {
    const stored = () => db.admin('select pod_id from pod_reports where pod_id = $1', [pod]);
    const snapshot = async (rounds: unknown[]) =>
      db.as(organizer, 'select save_tournament_snapshot($1)', [
        JSON.stringify({
          id: tournament,
          name: 'Liga',
          format: 'Commander',
          plannedRounds: 3,
          status: 'activo',
          players: await db.admin('select id, name from players where tournament_id = $1', [
            tournament,
          ]),
          rounds,
        }),
      ]);
    await send(ana);
    await snapshot([
      {
        id: round,
        number: 1,
        status: 'activa',
        seed: 1,
        pods: [{ id: pod, number: 1, playerIds: Object.values(seats) }],
      },
    ]);
    expect(await stored()).toHaveLength(1);
    await snapshot([]);
    expect(await stored()).toEqual([]);
  });
});

describe('Estadísticas en la mesa', () => {
  const statistics = (account: string) =>
    call<Record<string, unknown>>(account, 'get_my_table_statistics()');

  it('cuentan solo cuando quien organiza guardó la mesa', async () => {
    const before = await statistics(ana);
    await send(ana);
    expect(await statistics(ana)).toEqual(before);
    await saveTable();
    expect(await statistics(ana)).toMatchObject({
      games: Number(before.games) + 1,
      averageMulligans: 1,
      firstGames: 1,
      firstWins: 1,
      averageSeconds: 600,
    });
    expect(await statistics(beto)).toMatchObject({
      games: 1,
      averageMulligans: 2,
      firstGames: 0,
      outs: { life: 0, commander: 1, poison: 0 },
    });
    expect(await statistics(outsider)).toMatchObject({ games: 0, averageMulligans: null });
    await expect(statistics(organizer)).rejects.toThrow('Player account required');
  });

  it('un envío descartado no cuenta', async () => {
    const before = await statistics(beto);
    await send(ana);
    await review(organizer, 'discarded', (await reports())[0].reportedAt);
    await saveTable();
    expect(await statistics(beto)).toEqual(before);
  });
});
