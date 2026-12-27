import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase } from './database.ts';

type Card = { relation: string; memberSince: string; profile: null | { decks: unknown[] } };
type Friends = Record<'friends' | 'received' | 'sent' | 'suggestions', Record<string, unknown>[]>;

let db: Awaited<ReturnType<typeof createDatabase>>;
let ana: string;
let beto: string;
let carla: string;
let organizer: string;
/** Apodo de cada cuenta. */
const nick: Record<string, string> = {};

beforeAll(async () => {
  db = await createDatabase();
  organizer = await db.account('organizer');
});
afterAll(() => db.close());

// Tres jugadores sin relación en cada prueba.
beforeEach(async () => {
  ana = await db.account('player');
  beto = await db.account('player');
  carla = await db.account('player');
  for (const { id, nickname } of await db.admin<{ id: string; nickname: string }>(
    'select id, nickname from profiles',
  ))
    nick[id] = nickname;
});

const call = async <T>(account: string | null, sql: string, params: unknown[] = []) =>
  (await db.as<{ value: T }>(account, `select ${sql} as value`, params))[0].value;
const send = (from: string, to: string) =>
  call<string>(from, 'send_friend_request($1)', [nick[to] ?? to]);
const answer = (me: string, from: string, accept: boolean) =>
  call<boolean>(me, 'answer_friend_request($1, $2)', [nick[from], accept]);
const cancel = (me: string, to: string) =>
  call<boolean>(me, 'cancel_friend_request($1)', [nick[to]]);
const remove = (me: string, other: string) => call<boolean>(me, 'remove_friend($1)', [nick[other]]);
const list = (me: string) => call<Friends>(me, 'get_my_friends()');
const count = (me: string) => call<number>(me, 'count_friend_requests()');
const card = (viewer: string, target: string) =>
  call<Card | null>(viewer, 'get_player_card($1)', [nick[target]]);
const profile = (viewer: string | null, target: string) =>
  call<Record<string, unknown> | null>(viewer, 'get_public_profile($1)', [nick[target]]);
const share = (account: string, value: string) =>
  db.as(account, 'update profiles set profile_visibility = $1 where id = $2', [value, account]);
const befriend = async (one: string, two: string) => {
  await send(one, two);
  await answer(two, one, true);
};
const names = (items: Record<string, unknown>[]) => items.map((item) => item.nickname);

/** Un torneo con sus jugadores inscritos, cada uno con un comandante. */
async function playTogether(name: string, accounts: string[], isPublic = true) {
  const id = randomUUID();
  await db.admin(
    `insert into tournaments(id, owner_id, name, format, planned_rounds, status, is_public)
     values ($1, $2, $3, 'Commander', 3, 'finalizado', $4)`,
    [id, organizer, name, isPublic],
  );
  for (const account of accounts)
    await db.admin(
      `insert into players(tournament_id, name, profile_id, deck_name, deck_url, deck_commander, deck_colors)
       values ($1, $2, $3, 'Mazo', 'https://moxfield.com/decks/a', 'Krenko, Mob Boss', 'R')`,
      [id, nick[account], account],
    );
  return id;
}

describe('Solicitudes de amistad', () => {
  it('se envía por apodo, llega y al aceptarla los dos son amigos', async () => {
    expect(await call(ana, 'send_friend_request($1)', [` ${nick[beto].toUpperCase()} `])).toBe(
      'sent',
    );
    expect(names((await list(ana)).sent)).toEqual([nick[beto]]);
    expect(names((await list(beto)).received)).toEqual([nick[ana]]);
    expect([await count(ana), await count(beto)]).toEqual([0, 1]);
    expect(await answer(beto, ana, true)).toBe(true);
    for (const [me, other] of [
      [ana, beto],
      [beto, ana],
    ]) {
      const mine = await list(me);
      expect(names(mine.friends)).toEqual([nick[other]]);
      expect([mine.received, mine.sent]).toEqual([[], []]);
      expect(await count(me)).toBe(0);
    }
  });

  it('avisa por qué no se puede enviar', async () => {
    expect(await send(ana, ana)).toBe('self');
    expect(await send(ana, 'nadie-con-este-apodo')).toBe('not_found');
    expect(await send(ana, organizer)).toBe('not_found');
    expect(await send(ana, beto)).toBe('sent');
    expect(await send(ana, beto)).toBe('pending');
    await answer(beto, ana, true);
    expect(await send(ana, beto)).toBe('friends');
    expect(await send(beto, ana)).toBe('friends');
  });

  it('si los dos se la envían, quedan de amigos', async () => {
    await send(ana, beto);
    expect(await send(beto, ana)).toBe('accepted');
    expect(names((await list(ana)).friends)).toEqual([nick[beto]]);
  });

  it('un rechazo no se avisa y no se puede insistir', async () => {
    await send(ana, beto);
    expect(await answer(beto, ana, false)).toBe(true);
    // Quien la envió no nota la diferencia, ni cancelando y volviendo a enviar.
    expect(names((await list(ana)).sent)).toEqual([nick[beto]]);
    expect((await card(ana, beto))?.relation).toBe('sent');
    expect(await send(ana, beto)).toBe('pending');
    expect(await cancel(ana, beto)).toBe(true);
    expect((await list(ana)).sent).toEqual([]);
    expect((await card(ana, beto))?.relation).toBe('none');
    expect(await send(ana, beto)).toBe('sent');
    expect(await count(beto)).toBe(0);
    expect((await list(beto)).received).toEqual([]);
    expect((await card(beto, ana))?.relation).toBe('none');
    // Quien la rechazó sí puede cambiar de idea.
    expect(await send(beto, ana)).toBe('accepted');
  });

  it('tras un rechazo cancelado, la otra persona puede enviar la suya', async () => {
    await send(ana, beto);
    await answer(beto, ana, false);
    await cancel(ana, beto);
    expect(await send(beto, ana)).toBe('sent');
    expect(await count(ana)).toBe(1);
  });

  it('nadie acepta la solicitud que envió ni la de otra persona', async () => {
    await send(ana, beto);
    expect(await answer(ana, beto, true)).toBe(false);
    expect(await answer(carla, ana, true)).toBe(false);
    expect(await cancel(carla, beto)).toBe(false);
    expect(await remove(ana, beto)).toBe(false);
    expect((await list(ana)).friends).toEqual([]);
  });

  it('se cancela antes de que respondan y se quita a un amigo', async () => {
    await send(ana, beto);
    expect(await cancel(ana, beto)).toBe(true);
    expect((await list(beto)).received).toEqual([]);
    await befriend(ana, beto);
    expect(await cancel(ana, beto)).toBe(false);
    expect(await remove(beto, ana)).toBe(true);
    expect((await list(ana)).friends).toEqual([]);
    expect(await send(ana, beto)).toBe('sent');
  });

  it('tiene un tope de solicitudes sin responder', async () => {
    for (let index = 0; index < 50; index += 1) {
      const other = await db.account('player');
      await db.admin('insert into friendships(requester_id, receiver_id) values ($1, $2)', [
        ana,
        other,
      ]);
    }
    expect(await send(ana, beto)).toBe('limit');
    await send(carla, ana);
    expect(await send(ana, carla)).toBe('accepted');
  });
});

describe('Quién puede usarlo', () => {
  it('solo cuentas de jugador activas, y la tabla no se lee directo', async () => {
    await befriend(ana, beto);
    await expect(db.as(organizer, 'select get_my_friends()')).rejects.toThrow('Player account');
    await expect(send(organizer, ana)).rejects.toThrow('Player account');
    for (const sql of [
      'select get_my_friends()',
      'select count_friend_requests()',
      `select get_player_card('${nick[ana]}')`,
      `select send_friend_request('${nick[ana]}')`,
      'select * from friendships',
    ])
      await expect(db.as(null, sql), sql).rejects.toThrow('permission denied');
    for (const sql of [
      'select * from friendships',
      'delete from friendships',
      `select friend_relation('${ana}', '${beto}')`,
      `select is_active_player('${ana}')`,
      'select require_player()',
    ])
      await expect(db.as(ana, sql), sql).rejects.toThrow('permission denied');
  });

  it('una cuenta suspendida desaparece y no puede pedir nada', async () => {
    await befriend(ana, beto);
    await send(carla, ana);
    await db.admin('update profiles set suspended_at = now() where id = any($1)', [[beto, carla]]);
    const mine = await list(ana);
    expect([mine.friends, mine.received, await count(ana)]).toEqual([[], [], 0]);
    expect(await card(ana, beto)).toBeNull();
    await expect(send(beto, carla)).rejects.toThrow('Player account');
    expect(await call(beto, 'get_player_card($1)', [nick[ana]])).toBeNull();
  });

  it('al eliminar la cuenta se borran sus amistades', async () => {
    await befriend(ana, beto);
    await db.admin('delete from profiles where id = $1', [beto]);
    expect((await list(ana)).friends).toEqual([]);
  });
});

describe('Quién ve un perfil', () => {
  it('una cuenta nueva solo comparte con sus amigos', async () => {
    expect(await db.as(ana, 'select profile_visibility from profiles')).toEqual([
      { profile_visibility: 'friends' },
    ]);
  });

  it('cada opción se respeta para cada quien', async () => {
    await befriend(ana, beto);
    await send(carla, ana); // Pedirlo no basta.
    const seen = async () => ({
      ana: Boolean(await profile(ana, ana)),
      friend: Boolean(await profile(beto, ana)),
      other: Boolean(await profile(carla, ana)),
      organizer: Boolean(await profile(organizer, ana)),
      signedOut: Boolean(await profile(null, ana)),
    });
    const nobody = { ana: true, friend: false, other: false, organizer: false, signedOut: false };
    await share(ana, 'private');
    expect(await seen()).toEqual(nobody);
    await share(ana, 'friends');
    expect(await seen()).toEqual({ ...nobody, friend: true });
    await share(ana, 'public');
    expect(Object.values(await seen())).toEqual([true, true, true, true, true]);
    await share(ana, 'friends');
    await remove(ana, beto);
    expect(await seen()).toEqual(nobody);
  });

  it('no se puede guardar otra opción ni cambiar la de otra cuenta', async () => {
    await expect(share(ana, 'todos')).rejects.toThrow('profile_visibility');
    await db.as(ana, "update profiles set profile_visibility = 'public' where id = $1", [beto]);
    expect(await profile(ana, beto)).toBeNull();
  });

  it('la ficha siempre muestra apodo y alta, y lo demás solo si se puede ver', async () => {
    await db.as(
      ana,
      "insert into decks(profile_id, name, url) values ($1, 'Goblins', 'https://moxfield.com/decks/a')",
      [ana],
    );
    const hidden = await card(beto, ana);
    expect(hidden).toMatchObject({ nickname: nick[ana], relation: 'none', profile: null });
    expect(hidden?.memberSince).toBeTruthy();
    expect(JSON.stringify(hidden)).not.toMatch(/Goblins|@example\.com/);
    await send(ana, beto);
    expect((await card(beto, ana))?.relation).toBe('received');
    expect((await card(beto, ana))?.profile).toBeNull();
    await answer(beto, ana, true);
    const shown = await card(beto, ana);
    expect(shown?.relation).toBe('friends');
    expect(shown?.profile?.decks).toMatchObject([{ name: 'Goblins' }]);
    expect((await card(ana, ana))?.relation).toBe('self');
    expect((await card(organizer, ana))?.relation).toBe('none');
    expect(JSON.stringify(shown)).not.toContain('@example.com');
    expect(JSON.stringify(shown)).not.toContain(ana);
  });
});

describe('Migración', () => {
  it('aplicarla otra vez no vuelve a abrir los perfiles privados', async () => {
    await share(ana, 'private');
    const file = db.files.find((name) => name.endsWith('_amigos.sql'))!;
    await db.exec(
      readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), 'utf8'),
    );
    expect(await db.as(ana, 'select profile_visibility from profiles')).toEqual([
      { profile_visibility: 'private' },
    ]);
  });
});

describe('Lista de amigos', () => {
  it('dice el comandante más jugado, salvo si el perfil es privado', async () => {
    await befriend(ana, beto);
    expect((await list(ana)).friends).toMatchObject([{ visible: true, commander: null }]);
    await playTogether('Copa', [beto]);
    await playTogether('A puerta cerrada', [beto], false);
    expect((await list(ana)).friends).toMatchObject([
      { visible: true, commander: { name: 'Krenko, Mob Boss', colors: 'R' } },
    ]);
    await share(beto, 'private');
    expect((await list(ana)).friends).toMatchObject([{ visible: false, commander: null }]);
  });

  it('sugiere a quienes jugaron contigo y aún no conoces', async () => {
    await playTogether('Copa', [ana, beto, carla]);
    expect((await list(ana)).suggestions).toMatchObject([
      { nickname: nick[beto], tournament: 'Copa' },
      { nickname: nick[carla], tournament: 'Copa' },
    ]);
    await send(beto, ana);
    const mine = await list(ana);
    expect(mine.received).toMatchObject([{ nickname: nick[beto], tournament: 'Copa' }]);
    expect(names(mine.suggestions)).toEqual([nick[carla]]);
  });

  it('el torneo dice quién tiene cuenta solo con sesión', async () => {
    const id = await playTogether('Copa', [ana]);
    await db.admin("insert into players(tournament_id, name) values ($1, 'Invitado')", [id]);
    const [{ slug }] = await db.admin<{ slug: string }>(
      'select public_slug as slug from tournaments where id = $1',
      [id],
    );
    const accounts = async (viewer: string | null) =>
      (
        await call<{ players: { name: string; hasAccount: boolean }[] }>(
          viewer,
          'get_public_tournament($1)',
          [slug],
        )
      ).players
        .filter((player) => player.hasAccount)
        .map((player) => player.name);
    expect(await accounts(beto)).toEqual([nick[ana]]);
    expect(await accounts(null)).toEqual([]);
  });
});
