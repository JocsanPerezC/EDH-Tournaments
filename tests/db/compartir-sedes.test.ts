import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newEventDraft } from '@/domain/events';
import { createDatabase } from './database.ts';

type Similar = { id: string; ownerName: string; relation: string };
type Shared = { id: string; status: string; permissionId: string; address: string };
type Permission = { id: string; venueId: string; name: string; status: string; message: string };

let db: Awaited<ReturnType<typeof createDatabase>>;
let ana: string;
let bruno: string;
let carla: string;
/** De Ana: una pública, con punto en el mapa, y otra privada. */
let torre: string;
let casa: string;

beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());

const call = async <T>(account: string | null, sql: string, params: unknown[] = []) =>
  (await db.as<{ value: T }>(account, `select ${sql} as value`, params))[0].value;
const addVenue = async (owner: string, name: string, isPublic: boolean) =>
  (
    await db.as<{ id: string }>(
      owner,
      `insert into venues(name, country, province, canton, address, is_public, latitude, longitude)
       values ($1, 'CR', 'San José', 'Montes de Oca', 'Calle 3', $2, 9.93, -84.05) returning id`,
      [name, isPublic],
    )
  )[0].id;

beforeEach(async () => {
  // Cada prueba empieza sin las sedes de la anterior, que se llaman igual.
  await db.admin('delete from profiles');
  ana = await db.account('organizer');
  bruno = await db.account('organizer');
  carla = await db.account('organizer');
  torre = await addVenue(ana, 'La Torre', true);
  casa = await addVenue(ana, 'Casa de Ana', false);
});

const ask = (account: string, venue: string, message = '') =>
  call<string>(account, 'request_venue_permission($1, $2)', [venue, message]);
const permissions = (account: string) => call<Permission[]>(account, 'get_venue_permissions()');
const shared = (account: string) => call<Shared[]>(account, 'get_shared_venues()');
const answer = (account: string, id: string, accept: boolean) =>
  call<boolean>(account, 'answer_venue_request($1, $2)', [id, accept]);
const remove = (account: string, id: string) =>
  call<void>(account, 'remove_venue_permission($1)', [id]);
/** Bruno pide la sede y Ana acepta; devuelve el id del permiso. */
const allow = async (account = bruno) => {
  await ask(account, torre);
  const { id } = (await permissions(ana)).find((item) => item.status === 'pending')!;
  expect(await answer(ana, id, true)).toBe(true);
  return id;
};
const addTournament = async (owner: string, venue: string, status = 'activo') =>
  (
    await db.as<{ id: string }>(
      owner,
      `insert into tournaments(owner_id, name, format, planned_rounds, is_public, listed, venue_id, status)
       values ($1, 'Domingos', 'Commander', 3, true, true, $2, $3) returning id`,
      [owner, venue, status],
    )
  )[0].id;
const venueOf = async (table: 'tournaments' | 'events', id: string) =>
  (
    await db.admin<{ venue_id: string | null }>(`select venue_id from ${table} where id = $1`, [id])
  )[0].venue_id;
const saveEvent = async (owner: string, venueId: string | undefined, id?: string) => {
  const [{ today }] = await db.admin<{ today: string }>(
    "select (now() at time zone 'America/Costa_Rica')::date::text as today",
  );
  return call<string>(owner, 'save_event($1::jsonb)', [
    JSON.stringify({
      ...newEventDraft(),
      ...(id && { id }),
      name: 'Liga de Bruno',
      venueId,
      timeZone: 'America/Costa_Rica',
      startsOn: today,
      startTime: '00:00',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      visibility: 'public',
    }),
  ]);
};

describe('Buscar una sede parecida', () => {
  const find = (
    name: string,
    canton = '',
    point: [number | null, number | null] = [null, null],
    account = bruno,
  ) =>
    call<Similar[]>(account, 'find_similar_venues($1, $2, $3, $4, $5)', [
      name,
      'CR',
      canton,
      ...point,
    ]);

  it('la encuentra por nombre, sin tildes ni mayúsculas, en la misma ciudad', async () => {
    const [found] = await find('  lá TORRE ', 'montes de oca');
    expect(found).toMatchObject({ id: torre, relation: 'none' });
    expect(found.ownerName).toMatch(/^cuenta/);
    expect(await find('La Torre de San Pedro')).toHaveLength(1);
    expect(await find('La Torre', 'Cartago')).toEqual([]);
    expect(await find('El Dado Azul', 'Montes de Oca')).toEqual([]);
    expect(await find('')).toEqual([]);
  });

  it('la encuentra a menos de 100 metros, aunque el nombre sea otro', async () => {
    expect(await find('Otra tienda', 'San Pedro', [9.9305, -84.0502])).toHaveLength(1);
    expect(await find('Otra tienda', 'San Pedro', [9.932, -84.05])).toEqual([]);
  });

  it('no muestra las propias ni las privadas, y solo responde a organizadores', async () => {
    expect(await find('Casa de Ana')).toEqual([]);
    expect(await find('La Torre', '', [null, null], ana)).toEqual([]);
    expect(await find('La Torre', '', [null, null], await db.account('player'))).toEqual([]);
  });

  it('dice qué hay ya con esa sede', async () => {
    await ask(bruno, torre);
    expect((await find('La Torre'))[0].relation).toBe('pending');
  });
});

describe('Pedir permiso para una sede', () => {
  it('le llega a quien la administra, con el mensaje, y al aceptar se puede usar', async () => {
    expect(await ask(bruno, torre, '  Hola, Ana.  ')).toBe('sent');
    expect(await ask(bruno, torre)).toBe('pending');
    const [request, ...others] = await permissions(ana);
    expect(others).toEqual([]);
    expect(request).toMatchObject({ venueId: torre, status: 'pending', message: 'Hola, Ana.' });
    expect(await call(ana, 'count_venue_requests()')).toBe(1);
    // Mientras no acepte, no recibe la dirección ni puede usarla.
    expect(await shared(bruno)).toMatchObject([{ id: torre, status: 'pending', address: '' }]);
    await expect(addTournament(bruno, torre)).rejects.toThrow('event_venue');
    await expect(saveEvent(bruno, torre)).rejects.toThrow('event_venue');

    expect(await answer(ana, request.id, true)).toBe(true);
    expect(await answer(ana, request.id, false)).toBe(false);
    expect(await call(ana, 'count_venue_requests()')).toBe(0);
    expect(await shared(bruno)).toMatchObject([
      { id: torre, status: 'accepted', address: 'Calle 3' },
    ]);
    expect(await ask(bruno, torre)).toBe('accepted');
    const tournament = await addTournament(bruno, torre);
    const event = await saveEvent(bruno, torre);
    expect(await saveEvent(bruno, torre, event)).toBe(event);

    const page = await call<{ events: { id: string }[]; tournaments: { id: string }[] }>(
      null,
      'get_public_venue($1)',
      [torre],
    );
    expect(page.events.map((item) => item.id)).toEqual([event]);
    expect(page.tournaments.map((item) => item.id)).toContain(tournament);
    expect(await call(null, 'get_event($1)', [event])).toMatchObject({ venueId: torre });
    // El permiso es solo para usarla: no la edita ni la lee directo.
    expect(await db.as(bruno, 'select id from venues')).toEqual([]);
    expect(
      await db.as(bruno, "update venues set name = 'Mía' where id = $1 returning id", [torre]),
    ).toEqual([]);

    await db.admin('update profiles set suspended_at = now() where id = $1', [bruno]);
    expect(await call(null, 'get_public_venue($1)', [torre])).toMatchObject({
      events: [],
      tournaments: [],
    });
  });

  it('si la rechaza, se entera, la puede quitar y no insiste hasta 30 días después', async () => {
    await ask(bruno, torre);
    const [{ id }] = await permissions(ana);
    await answer(ana, id, false);
    expect(await shared(bruno)).toMatchObject([{ status: 'rejected', address: '' }]);
    expect(await permissions(ana)).toEqual([]);
    await remove(bruno, id);
    expect(await shared(bruno)).toEqual([]);
    expect(await ask(bruno, torre)).toBe('rejected');
    await db.admin("update venue_permissions set responded_at = now() - interval '31 days'");
    expect(await ask(bruno, torre)).toBe('sent');
    expect(await shared(bruno)).toMatchObject([{ status: 'pending' }]);
  });

  it('no se pide una privada ni una propia, y otra cuenta no puede responder ni quitar', async () => {
    expect(await ask(bruno, casa)).toBe('not_found');
    expect(await ask(ana, torre)).toBe('not_found');
    await ask(bruno, torre);
    const [{ id }] = await permissions(ana);
    expect(await answer(carla, id, true)).toBe(false);
    expect(await answer(bruno, id, true)).toBe(false);
    await remove(carla, id);
    expect(await permissions(ana)).toHaveLength(1);
    expect(await permissions(carla)).toEqual([]);
    // Quien la pidió sí puede cancelarla.
    await remove(bruno, id);
    expect(await permissions(ana)).toEqual([]);
  });

  it('la administración ve las que puede usar otra cuenta; los demás no', async () => {
    await allow();
    const admin = await db.account('admin');
    const asked = (account: string) => call<Shared[]>(account, 'get_shared_venues($1)', [bruno]);
    expect(await asked(admin)).toHaveLength(1);
    expect(await asked(carla)).toEqual([]);
  });

  it('no se lee la tabla directo ni se usa sin cuenta de organizador', async () => {
    const player = await db.account('player');
    await expect(ask(player, torre)).rejects.toThrow('Organizer account');
    for (const sql of [
      'select get_venue_permissions()',
      'select get_shared_venues()',
      'select count_venue_requests()',
      `select request_venue_permission('${torre}', '')`,
    ])
      await expect(db.as(null, sql), sql).rejects.toThrow('permission denied');
    for (const sql of ['select * from venue_permissions', 'delete from venue_permissions'])
      await expect(db.as(ana, sql), sql).rejects.toThrow('permission denied');
  });
});

describe('Dejar de compartir una sede', () => {
  it('lo terminado se queda; lo que falta sigue, sin la sede', async () => {
    const permission = await allow();
    const finished = await addTournament(bruno, torre, 'finalizado');
    const open = await addTournament(bruno, torre);
    const event = await saveEvent(bruno, torre);
    const other = await addTournament(ana, torre);
    await remove(ana, permission);

    expect(await venueOf('tournaments', finished)).toBe(torre);
    expect(await venueOf('tournaments', open)).toBeNull();
    expect(await venueOf('tournaments', other)).toBe(torre);
    const copy = await venueOf('events', event);
    expect(copy).not.toBe(torre);
    expect(
      await db.as(bruno, 'select id, name, address, is_public, image_path from venues'),
    ).toEqual([
      { id: copy, name: 'La Torre', address: 'Calle 3', is_public: false, image_path: null },
    ]);
    // El evento se sigue editando con su copia, y la sede ya no se puede elegir.
    expect(await saveEvent(bruno, copy!, event)).toBe(event);
    await expect(addTournament(bruno, torre)).rejects.toThrow('event_venue');
    // El torneo terminado se puede seguir corrigiendo.
    await db.as(bruno, "update tournaments set name = 'Final' where id = $1", [finished]);
    expect(await ask(bruno, torre)).toBe('sent');
  });

  it('un evento que ya terminó se queda en la sede, sin su dirección si pasa a privada', async () => {
    const permission = await allow();
    const [ended, past, reached, open] = [
      await saveEvent(bruno, torre),
      await saveEvent(bruno, torre),
      await saveEvent(bruno, torre),
      await saveEvent(bruno, torre),
    ];
    await db.admin("update events set status = 'ended' where id = $1", [ended]);
    await db.admin(
      `update events set starts_on = starts_on - 30, ends_on = starts_on - 20 where id = $1`,
      [past],
    );
    await db.admin('update events set target = 1 where id = $1', [reached]);
    await db.exec(`set session_replication_role = replica;
      update tournaments set status = 'finalizado' where event_id = '${reached}';
      set session_replication_role = origin;`);
    await remove(ana, permission);
    for (const id of [ended, past, reached]) expect(await venueOf('events', id)).toBe(torre);
    expect(await venueOf('events', open)).not.toBe(torre);
    await db.as(ana, "update venues set is_public = false, address = 'Nueva' where id = $1", [
      torre,
    ]);
    expect(await call(bruno, 'get_event($1)', [ended])).toMatchObject({
      address: '',
      venueId: null,
    });
  });

  it('al reabrir un torneo terminado sin permiso, queda sin sede; con permiso, la conserva', async () => {
    const permission = await allow();
    const reopen = async () => {
      const id = await addTournament(bruno, torre, 'finalizado');
      return async () => {
        await db.as(bruno, "update tournaments set status = 'activo' where id = $1", [id]);
        return venueOf('tournaments', id);
      };
    };
    const [before, after] = [await reopen(), await reopen()];
    expect(await before()).toBe(torre);
    await remove(ana, permission);
    expect(await after()).toBeNull();
  });

  it('una solicitud deja de verse mientras la sede no es pública', async () => {
    await ask(bruno, torre);
    await db.as(ana, 'update venues set is_public = false where id = $1', [torre]);
    expect(await shared(bruno)).toEqual([]);
  });

  it('aplicar la migración dos veces no cambia nada', async () => {
    const permission = await allow();
    const file = db.files.find((name) => name.endsWith('_compartir_sedes.sql'))!;
    await db.exec(
      readFileSync(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'),
    );
    expect(await permissions(ana)).toMatchObject([{ id: permission, status: 'accepted' }]);
  });

  it('quien la usa también puede dejarla', async () => {
    const permission = await allow();
    const open = await addTournament(bruno, torre);
    await remove(bruno, permission);
    expect(await shared(bruno)).toEqual([]);
    expect(await venueOf('tournaments', open)).toBeNull();
  });

  it('borrar la sede o la cuenta de su dueño no borra lo de los demás', async () => {
    await allow();
    const finished = await addTournament(bruno, torre, 'finalizado');
    const event = await saveEvent(bruno, torre);
    const mine = await addTournament(ana, torre);
    // En uso por su dueña: sigue sin poder borrarse, y no se separa nada.
    await expect(db.as(ana, 'delete from venues where id = $1', [torre])).rejects.toThrow(
      'foreign key',
    );
    expect(await venueOf('events', event)).toBe(torre);

    await db.admin('delete from profiles where id = $1', [ana]);
    expect(await db.admin('select id from tournaments where id = $1', [mine])).toEqual([]);
    expect(await venueOf('tournaments', finished)).toBeNull();
    expect(await call(bruno, 'get_event($1)', [event])).toMatchObject({
      venue: 'La Torre',
      canManage: true,
    });
  });

  it('borrar la cuenta de quien la usa no toca la sede', async () => {
    await allow();
    await saveEvent(bruno, torre);
    await db.admin('delete from profiles where id = $1', [bruno]);
    expect(await permissions(ana)).toEqual([]);
    expect(await db.as(ana, 'select id from venues where id = $1', [torre])).toHaveLength(1);
  });
});
