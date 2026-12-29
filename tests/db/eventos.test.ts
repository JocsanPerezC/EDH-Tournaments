import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newEventDraft } from '@/domain/events';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let owner: string;
let other: string;
let player: string;
let root: string;
let today: string;
let venue: string;
beforeAll(async () => {
  db = await createDatabase();
  other = await db.account('organizer');
  player = await db.account('player');
  root = await db.account('super_admin');
});
afterAll(() => db.close());

// Cada prueba usa otra cuenta: el límite de eventos y los permisos no se mezclan.
beforeEach(async () => {
  owner = await db.account('organizer');
  [{ today }] = await db.admin<{ today: string }>(
    "select (now() at time zone 'America/Costa_Rica')::date::text as today",
  );
  [{ id: venue }] = await db.as<{ id: string }>(
    owner,
    "insert into venues(name, country, province, canton, address) values ('Casa', 'CR', 'Alajuela', 'San Carlos', 'Dirección secreta') returning id",
  );
});

const save = async (account: string, changes: Record<string, unknown> = {}) => {
  const payload = {
    ...newEventDraft(),
    name: 'Liga de prueba',
    venueId: venue,
    timeZone: 'America/Costa_Rica',
    startsOn: today,
    startTime: '00:00',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    ...changes,
  };
  const [{ id }] = await db.as<{ id: string }>(account, 'select save_event($1::jsonb) as id', [
    JSON.stringify(payload),
  ]);
  return id;
};
type Event = { address?: string; canManage: boolean; tournaments: { id: string }[] };
const open = async (account: string | null, id: string) =>
  (await db.as<{ event: Event | null }>(account, 'select get_event($1) as event', [id]))[0].event;
const listed = async (id: string) => {
  const [{ events }] = await db.as<{ events: { id: string }[] }>(
    player,
    'select list_events() as events',
  );
  return events.some((event) => event.id === id);
};
const editions = (id: string) =>
  db.admin<{ id: string; event_number: number; is_public: boolean }>(
    'select id, event_number, is_public from tournaments where event_id = $1',
    [id],
  );

describe('Eventos', () => {
  it('crea el torneo del día al guardar, una sola vez', async () => {
    const id = await save(owner);
    await db.admin('select event_internal.process_events()');
    expect(await editions(id)).toMatchObject([{ event_number: 1, is_public: true }]);
  });

  it('sus torneos muestran la imagen del evento', async () => {
    const id = await save(owner, { visibility: 'public' });
    const path = id + '/' + crypto.randomUUID();
    await db.as(owner, 'select set_event_image($1, $2)', [id, path]);
    const [{ event }] = await db.as<{ event: { tournaments: Record<string, unknown>[] } }>(
      owner,
      'select get_event($1) as event',
      [id],
    );
    expect(event.tournaments).toMatchObject([{ imagePath: null, eventImagePath: path }]);
  });

  it('sus torneos muestran el enlace de Companion del evento y pueden tener uno propio', async () => {
    const link = 'https://magic.wizards.com/en/products/companion-app?shortCode=';
    const id = await save(owner, { companionUrl: link + 'EVENTO1' });
    const read = async () => {
      const [{ event }] = await db.as<{
        event: { companionUrl: string; tournaments: Record<string, unknown>[] };
      }>(owner, 'select get_event($1) as event', [id]);
      return event;
    };
    expect(await read()).toMatchObject({
      companionUrl: link + 'EVENTO1',
      tournaments: [{ companionUrl: '', eventCompanionUrl: link + 'EVENTO1' }],
    });
    const change = (url: string) =>
      db.as(owner, 'update tournaments set companion_url = $1 where event_id = $2', [url, id]);
    await change(link + 'TORNEO1');
    // Una versión anterior de la app no envía el enlace: se conserva.
    await save(owner, { id, companionUrl: undefined });
    expect(await read()).toMatchObject({
      companionUrl: link + 'EVENTO1',
      tournaments: [{ companionUrl: link + 'TORNEO1' }],
    });
    await save(owner, { id, companionUrl: '' });
    expect(await read()).toMatchObject({ companionUrl: '' });
    for (const url of [
      'https://wizards.com.ejemplo.com/',
      'https://ejemplo.com/',
      'javascript:1',
    ]) {
      await expect(change(url)).rejects.toThrow('tournaments_companion_url_check');
      await expect(save(owner, { id, companionUrl: url })).rejects.toThrow(
        'events_companion_url_check',
      );
    }
  });

  it('el torneo del día nace con el desempate del evento y luego conserva el suyo', async () => {
    const id = await save(owner, { tieBreakers: ['time', 'kills'] });
    const read = async () => {
      const [{ event }] = await db.as<{
        event: { tieBreakers: string[]; tournaments: { tieBreakers: string[] }[] };
      }>(owner, 'select get_event($1) as event', [id]);
      return [event.tieBreakers, event.tournaments[0].tieBreakers];
    };
    expect(await read()).toEqual([
      ['time', 'kills'],
      ['time', 'kills'],
    ]);
    // Una versión anterior de la app no lo envía: se conserva.
    await save(owner, { id, tieBreakers: undefined });
    expect((await read())[0]).toEqual(['time', 'kills']);
    await save(owner, { id, tieBreakers: [] });
    expect(await read()).toEqual([[], ['time', 'kills']]);
    await expect(save(owner, { id, tieBreakers: ['otro'] })).rejects.toThrow(
      'events_tie_breakers_check',
    );
    const old = await save(owner, { tieBreakers: undefined });
    const [saved] = await db.admin('select tie_breakers from events where id = $1', [old]);
    expect(saved).toEqual({ tie_breakers: ['kills', 'opponents'] });
  });

  it('solo quien organiza puede editarlo, cancelar fechas o eliminarlo', async () => {
    const id = await save(owner);
    for (const account of [other, player]) {
      await expect(save(account, { id })).rejects.toThrow('event_forbidden');
      await expect(db.as(account, 'select cancel_event_date($1, $2)', [id, today])).rejects.toThrow(
        'event_forbidden',
      );
      await expect(db.as(account, 'select delete_event($1)', [id])).rejects.toThrow(
        'event_forbidden',
      );
      expect(await open(account, id)).toMatchObject({ canManage: false });
    }
    await expect(db.as(null, 'select save_event($1::jsonb)', ['{}'])).rejects.toThrow(
      'permission denied',
    );
    expect(await open(owner, id)).toMatchObject({ canManage: true });
  });

  it('un organizador suspendido no puede guardar eventos', async () => {
    const id = await save(owner);
    await db.admin('update profiles set suspended_at = now() where id = $1', [owner]);
    await expect(save(owner, { id })).rejects.toThrow('event_forbidden');
  });

  it('un evento privado solo lo ven quien organiza y quien participa', async () => {
    const id = await save(owner, { visibility: 'private' });
    expect(await listed(id)).toBe(false);
    for (const account of [null, other, player]) expect(await open(account, id)).toBeNull();
    const [edition] = await editions(id);
    await db.admin("insert into players(tournament_id, name, profile_id) values ($1, 'Ana', $2)", [
      edition.id,
      player,
    ]);
    expect(await open(player, id)).toMatchObject({ canManage: false });
    expect(await open(other, id)).toBeNull();
  });

  it('la dirección de una sede privada solo la ve quien participa', async () => {
    const id = await save(owner);
    for (const account of [null, player])
      expect(JSON.stringify(await open(account, id))).not.toContain('Dirección secreta');
    const [edition] = await editions(id);
    await db.admin("insert into players(tournament_id, name, profile_id) values ($1, 'Ana', $2)", [
      edition.id,
      player,
    ]);
    expect(await open(player, id)).toMatchObject({ address: 'Dirección secreta' });
  });

  it('no expone el identificador de las cuentas', async () => {
    const id = await save(owner);
    const [edition] = await editions(id);
    await db.admin("insert into players(tournament_id, name, profile_id) values ($1, 'Ana', $2)", [
      edition.id,
      player,
    ]);
    const event = JSON.stringify(await open(null, id));
    const [{ nickname }] = await db.as(player, 'select nickname from profiles');
    expect(event).toContain(nickname);
    expect(event).not.toContain(player);
    expect(event).not.toContain(owner);
  });

  it('solo se elimina un evento finalizado, con todos sus torneos', async () => {
    const id = await save(owner);
    await expect(db.as(owner, 'select delete_event($1)', [id])).rejects.toThrow('event_not_ended');
    await save(owner, { id, status: 'ended' });
    await db.as(owner, 'select delete_event($1)', [id]);
    expect(await editions(id)).toEqual([]);
    expect(await open(owner, id)).toBeNull();
  });
});

describe('Moderación', () => {
  it('solo un superadministrador corrige los textos de un evento ajeno', async () => {
    const id = await save(owner);
    const admin = await db.account('admin');
    const edit = (account: string | null, name = ' Corregido ') =>
      db.as(account, "select admin_update_event($1, $2, 'Info', '₡1000')", [id, name]);
    for (const account of [owner, player, admin])
      await expect(edit(account)).rejects.toThrow('admin_forbidden');
    await expect(edit(null)).rejects.toThrow('permission denied');
    await expect(edit(root, ' ')).rejects.toThrow('events_name_check');

    await edit(root);
    await edit(root); // Repetirlo no cambia nada ni se registra otra vez.
    expect(
      await db.admin('select name, information, price, owner_id from events where id = $1', [id]),
    ).toEqual([{ name: 'Corregido', information: 'Info', price: '₡1000', owner_id: owner }]);
    expect(
      await db.admin(
        "select actor_id from admin_audit_log where action = 'event.updated' and target_id = $1",
        [id],
      ),
    ).toEqual([{ actor_id: root }]);
  });

  it('solo un superadministrador oculta un evento y quien organiza no lo republica', async () => {
    const id = await save(owner);
    const admin = await db.account('admin');
    const hide = (account: string, hidden: boolean) =>
      db.as(account, 'select admin_set_event_hidden($1, $2)', [id, hidden]);
    for (const account of [owner, player, admin])
      await expect(hide(account, true)).rejects.toThrow('admin_forbidden');

    expect(await listed(id)).toBe(true);
    await hide(root, true);
    expect(await listed(id)).toBe(false);
    expect(await open(null, id)).toBeNull();
    expect(await editions(id)).toMatchObject([{ is_public: false }]);
    await expect(save(owner, { id, visibility: 'public' })).rejects.toThrow();

    await hide(root, false);
    expect(await listed(id)).toBe(true);
  });
});

describe('Sedes', () => {
  const directory = async () => {
    const [{ venues }] = await db.as<{ venues: { id: string }[] }>(
      player,
      'select list_public_venues() as venues',
    );
    return venues.map((entry) => entry.id);
  };

  it('cada organizador administra solo las suyas y un jugador ninguna', async () => {
    for (const account of [other, player]) {
      expect(await db.as(account, 'select id from venues where id = $1', [venue])).toEqual([]);
      expect(
        await db.as(account, "update venues set name = 'X' where id = $1 returning id", [venue]),
      ).toEqual([]);
    }
    await expect(
      db.as(player, "insert into venues(name, province, canton) values ('X', '', 'Y')"),
    ).rejects.toThrow('row-level security');
  });

  it('un superadministrador corrige una sede ajena sin cambiar dueño ni ocultarla', async () => {
    const admin = await db.account('admin');
    const edit = "update venues set address = 'Calle 1' where id = $1 returning owner_id";
    expect(await db.as(admin, edit, [venue])).toEqual([]);
    expect(await db.as(root, edit, [venue])).toEqual([{ owner_id: owner }]);
    for (const change of ['owner_id = auth.uid()', 'hidden = true'])
      await expect(
        db.as(root, `update venues set ${change} where id = $1`, [venue]),
      ).rejects.toThrow('permission denied');
    await db.as(owner, "update venues set address = 'Calle 2' where id = $1", [venue]);
    // Solo queda registrado el cambio hecho por otra cuenta.
    expect(
      await db.admin(
        "select actor_id from admin_audit_log where action = 'venue.updated' and target_id = $1",
        [venue],
      ),
    ).toEqual([{ actor_id: root }]);
  });

  it('una sede privada no sale en el directorio ni tiene página', async () => {
    const page = async () =>
      (await db.as<{ v: unknown }>(null, 'select get_public_venue($1) as v', [venue]))[0].v;
    expect(await directory()).not.toContain(venue);
    expect(await page()).toBeNull();
    await db.as(owner, 'update venues set is_public = true where id = $1', [venue]);
    expect(await directory()).toContain(venue);
    expect(await page()).toMatchObject({ address: 'Dirección secreta' });
  });

  it('solo su dueño o un superadministrador cambia la foto, y sale en su página', async () => {
    const path = `${venue}/${crypto.randomUUID()}`;
    const change = (account: string, value: string | null) =>
      db.as(account, 'update venues set image_path = $2 where id = $1 returning id', [
        venue,
        value,
      ]);
    const upload = (account: string) =>
      db.as(
        account,
        "insert into storage.objects(bucket_id, name, owner_id) values ('venue-images', $1, $2)",
        [path, account],
      );
    for (const account of [other, player]) {
      expect(await change(account, path)).toEqual([]);
      await expect(upload(account)).rejects.toThrow('row-level security');
    }
    await expect(change(owner, `${crypto.randomUUID()}/${crypto.randomUUID()}`)).rejects.toThrow(
      'venues_image_path_check',
    );
    await upload(owner);
    await change(owner, path);
    await db.as(owner, 'update venues set is_public = true where id = $1', [venue]);
    const [{ page }] = await db.as(null, 'select get_public_venue($1) as page', [venue]);
    expect(page).toMatchObject({ imagePath: path });
    expect(await change(root, null)).toHaveLength(1);
    expect(
      await db.as(root, 'delete from storage.objects where name = $1 returning name', [path]),
    ).toEqual([{ name: path }]);
  });

  it('un torneo solo dice en qué sede se juega si la sede es pública', async () => {
    const id = await save(owner, { visibility: 'public' });
    const place = async () => {
      const [{ event }] = await db.as<{ event: { tournaments: { venuePlace: unknown }[] } }>(
        player,
        'select get_event($1) as event',
        [id],
      );
      return event.tournaments[0].venuePlace;
    };
    expect(await place()).toBeNull();
    await db.as(owner, 'update venues set is_public = true where id = $1', [venue]);
    expect(await place()).toEqual({
      name: 'Casa',
      canton: 'San Carlos',
      province: 'Alajuela',
      country: 'CR',
    });
  });

  it('nadie usa en su evento la sede de otra cuenta', async () => {
    await expect(save(other)).rejects.toThrow('event_venue');
  });
});
