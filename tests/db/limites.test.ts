import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let owner: string;
beforeAll(async () => {
  db = await createDatabase();
  owner = await db.account('organizer');
});
afterAll(() => db.close());

const create = async (values: Record<string, unknown> = {}) => {
  const row = {
    owner_id: owner,
    name: 'Prueba',
    format: 'Commander',
    planned_rounds: 3,
    ...values,
  };
  const keys = Object.keys(row);
  // Sin RETURNING, que aquí tendría que pasar por la política de lectura.
  await db.as(
    owner,
    `insert into tournaments(${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(row),
  );
  const [{ id }] = await db.admin<{ id: string }>(
    'select id from tournaments where owner_id = $1 order by created_at desc limit 1',
    [owner],
  );
  return id;
};
const addVenue = (account: string, name: string) =>
  db.as(account, `insert into venues(name, province, canton) values ($1, 'Alajuela', 'Grecia')`, [
    name,
  ]);

describe('Límites del torneo', () => {
  it('admite hasta 12 rondas, 120 caracteres de nombre y 50 de formato', async () => {
    await create({ planned_rounds: 12, name: 'n'.repeat(120), format: 'f'.repeat(50) });
    await expect(create({ planned_rounds: 13 })).rejects.toThrow('tournament_rounds');
    await expect(create({ name: 'n'.repeat(121) })).rejects.toThrow('tournament_name');
    await expect(create({ format: 'f'.repeat(51) })).rejects.toThrow('tournament_format');
  });

  it('mesas libres sigue sin máximo de partidas', async () => {
    await create({ free_tables: true, planned_rounds: 1000 });
  });

  it('un torneo que ya pasaba el límite se puede seguir editando', async () => {
    const id = await create();
    await db.exec('alter table tournaments disable trigger guard_tournament_limits');
    await db.admin('update tournaments set planned_rounds = 15 where id = $1', [id]);
    await db.exec('alter table tournaments enable trigger guard_tournament_limits');
    await db.as(owner, "update tournaments set name = 'Otro', planned_rounds = 15 where id = $1", [
      id,
    ]);
    await expect(
      db.as(owner, 'update tournaments set planned_rounds = 14 where id = $1', [id]),
    ).rejects.toThrow('tournament_rounds');
  });

  it('no se agregan jugadores por encima del cupo, ni de uno en uno ni juntos', async () => {
    const id = await create({ max_players: 3 });
    const add = (...names: string[]) =>
      db.as(owner, 'insert into players(tournament_id, name) select $1, unnest($2::text[])', [
        id,
        names,
      ]);
    await expect(add('A', 'B', 'C', 'D')).rejects.toThrow('full');
    await add('A', 'B', 'C');
    await expect(add('D')).rejects.toThrow('full');
  });
});

describe('Rondas de un evento', () => {
  const payload = (venueId: string, change: Record<string, unknown> = {}) => ({
    name: 'Liga',
    information: '',
    format: 'Commander',
    plannedRounds: 12,
    maxPlayers: 16,
    maxTables: 4,
    tracksKills: false,
    tracksFirstBlood: false,
    tracksWinMethod: false,
    winMethods: ['combat'],
    maxBracket: null,
    ruleTags: [],
    venueId,
    price: '',
    visibility: 'private',
    status: 'active',
    startsOn: '2099-01-01',
    startTime: '18:00',
    timeZone: 'America/Costa_Rica',
    frequency: 'weekly',
    weekdays: [4],
    endsOn: null,
    target: null,
    ...change,
  });

  it('admite hasta 12 y respeta un evento que ya tenía más, con sus fechas', async () => {
    const account = await db.account('organizer');
    await addVenue(account, 'Mesa');
    const [venue] = await db.admin<{ id: string }>('select id from venues where owner_id = $1', [
      account,
    ]);
    const save = async (change: Record<string, unknown>) =>
      (
        await db.as<{ id: string }>(account, 'select save_event($1) as id', [
          JSON.stringify(payload(venue.id, change)),
        ])
      )[0].id;
    await expect(save({ plannedRounds: 13 })).rejects.toThrow('event_rounds');
    const id = await save({});
    await db.exec('alter table events disable trigger guard_event_rounds');
    await db.admin('update events set planned_rounds = 15 where id = $1', [id]);
    await db.exec('alter table events enable trigger guard_event_rounds');
    await save({ id, name: 'Liga nueva', plannedRounds: 15 });
    await expect(save({ id, plannedRounds: 14 })).rejects.toThrow('event_rounds');
    // La fecha que crea la base copia las 15.
    await db.admin(
      `insert into tournaments(owner_id, name, format, planned_rounds, event_id, event_date, event_starts_at, event_number)
       values ($1, 'Liga 1', 'Commander', 15, $2, '2099-01-01', '2099-01-01T18:00:00Z', 1)`,
      [account, id],
    );
  });
});

describe('Sedes y mazos', () => {
  it('10 sedes por cuenta, sin contar la copia que deja la base', async () => {
    const account = await db.account('organizer');
    for (let index = 0; index < 10; index += 1) await addVenue(account, `Sede ${index}`);
    await expect(addVenue(account, 'Otra')).rejects.toThrow('venue_limit');
    await addVenue(owner, 'De otra cuenta');
    await db.admin(
      `insert into venues(owner_id, name, province, canton) values ($1, 'Copia', 'Alajuela', 'Grecia')`,
      [account],
    );
  });

  it('20 mazos por jugador', async () => {
    const player = await db.account('player');
    const add = () =>
      db.as(player, "insert into decks(profile_id, name) values ($1, 'Goblins')", [player]);
    for (let index = 0; index < 20; index += 1) await add();
    await expect(add()).rejects.toThrow('deck_limit');
  });
});
