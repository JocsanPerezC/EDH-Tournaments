import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newEventDraft } from '@/domain/events';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let ana: string;
let beto: string;
let owner: string;
/** Dos sedes públicas y una privada de la misma cuenta. */
let torre: string;
let dado: string;
let casa: string;

beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());

const call = async <T>(account: string | null, sql: string, params: unknown[] = []) =>
  (await db.as<{ value: T }>(account, `select ${sql} as value`, params))[0].value;
const addVenue = async (name: string, isPublic: boolean) => {
  const [{ id }] = await db.as<{ id: string }>(
    owner,
    `insert into venues(name, country, province, canton, address, is_public)
     values ($1, 'CR', 'San José', 'Montes de Oca', 'Calle 3', $2) returning id`,
    [name, isPublic],
  );
  return id;
};
beforeEach(async () => {
  ana = await db.account('player');
  beto = await db.account('player');
  owner = await db.account('organizer');
  torre = await addVenue('La Torre', true);
  dado = await addVenue('El Dado Azul', true);
  casa = await addVenue('Mi casa', false);
});

const follow = (account: string | null, venue: string, on = true) =>
  call<boolean>(account, 'set_venue_follow($1, $2)', [venue, on]);
const followed = async (account: string) =>
  (await call<{ id: string }[]>(account, 'get_followed_venues()')).map((venue) => venue.id);
const followers = (account: string) =>
  call<Record<string, number>>(account, 'get_venue_followers()');

describe('Seguir sedes', () => {
  it('sigue, repite sin duplicar y deja de seguir; la última va primero', async () => {
    expect(await follow(ana, torre)).toBe(true);
    expect(await follow(ana, dado)).toBe(true);
    expect(await follow(ana, torre)).toBe(true);
    expect(await followed(ana)).toEqual([dado, torre]);
    expect(await followed(beto)).toEqual([]);
    expect(await follow(ana, dado, false)).toBe(false);
    expect(await followed(ana)).toEqual([torre]);
  });

  it('una sede privada no se sigue, y si deja de ser pública no sale mientras tanto', async () => {
    expect(await follow(ana, casa)).toBe(false);
    expect(await follow(ana, crypto.randomUUID())).toBe(false);
    await follow(ana, torre);
    const publish = (value: boolean) =>
      db.as(owner, 'update venues set is_public = $1 where id = $2', [value, torre]);
    await publish(false);
    expect(await followed(ana)).toEqual([]);
    await publish(true);
    expect(await followed(ana)).toEqual([torre]);
    // Aunque sea privada se puede dejar de seguir.
    await publish(false);
    await follow(ana, torre, false);
    await publish(true);
    expect(await followed(ana)).toEqual([]);
  });

  it('quien la administra ve cuántos la siguen, solo en las suyas', async () => {
    await follow(ana, torre);
    await follow(beto, torre);
    await follow(beto, dado);
    expect(await followers(owner)).toEqual({ [torre]: 2, [dado]: 1 });
    expect(await followers(await db.account('organizer'))).toEqual({});
    await db.admin('update profiles set suspended_at = now() where id = $1', [beto]);
    expect(await followers(owner)).toEqual({ [torre]: 1 });
  });

  it('solo es para cuentas de jugador activas, y la tabla no se lee directo', async () => {
    await follow(ana, torre);
    await expect(follow(owner, torre)).rejects.toThrow('Player account');
    expect(await followed(owner)).toEqual([]);
    for (const sql of [
      `select set_venue_follow('${torre}', true)`,
      'select get_followed_venues()',
      'select get_venue_followers()',
      'select get_my_last_event()',
    ])
      await expect(db.as(null, sql), sql).rejects.toThrow('permission denied');
    for (const account of [ana, owner])
      for (const sql of ['select * from venue_follows', 'delete from venue_follows'])
        await expect(db.as(account, sql), sql).rejects.toThrow('permission denied');
    await db.admin('update profiles set suspended_at = now() where id = $1', [ana]);
    expect(await followed(ana)).toEqual([]);
    await expect(follow(ana, dado)).rejects.toThrow('Player account');
  });

  it('se borra con la sede y con la cuenta', async () => {
    await follow(ana, torre);
    await follow(ana, dado);
    await follow(beto, dado);
    await db.as(owner, 'delete from venues where id = $1', [torre]);
    expect(await followed(ana)).toEqual([dado]);
    await db.admin('delete from profiles where id = $1', [ana]);
    expect(await followers(owner)).toEqual({ [dado]: 1 });
  });
});

describe('Último evento', () => {
  const save = async (name: string, venueId: string) => {
    const [{ today }] = await db.admin<{ today: string }>(
      "select (now() at time zone 'America/Costa_Rica')::date::text as today",
    );
    const payload = {
      ...newEventDraft(),
      name,
      venueId,
      timeZone: 'America/Costa_Rica',
      startsOn: today,
      startTime: '00:00',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      visibility: 'private',
    };
    return call<string>(owner, 'save_event($1::jsonb)', [JSON.stringify(payload)]);
  };
  const join = (account: string, event: string) =>
    db.admin(
      `insert into players(tournament_id, name, profile_id)
       select id, 'Jugador', $1 from tournaments where event_id = $2`,
      [account, event],
    );
  /** La app no deja mover la fecha de una jornada: se cambia sin los disparadores que lo impiden. */
  const moveBack = (event: string, days: number) =>
    db.exec(`set session_replication_role = replica;
      update tournaments set event_date = event_date - ${days} where event_id = '${event}';
      set session_replication_role = origin;`);
  const last = (account: string) =>
    call<{ name: string; address: string; venueId: string | null } | null>(
      account,
      'get_my_last_event()',
    );

  it('es el de la jornada más reciente en que se inscribió, sin mostrar una sede privada', async () => {
    expect(await last(ana)).toBeNull();
    const house = await save('En casa', casa);
    const league = await save('Liga', torre);
    await join(ana, league);
    expect(await last(ana)).toMatchObject({ name: 'Liga', venueId: torre });
    await join(ana, house);
    await moveBack(league, 7);
    const event = await last(ana);
    expect(event).toMatchObject({ name: 'En casa', venueId: null });
    expect(event?.address ?? '').not.toContain('Calle 3');
    expect(await last(beto)).toBeNull();
  });
});
