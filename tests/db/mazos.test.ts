import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
let ana: string;
let late: string;
const tournament = randomUUID();
const seats = { ana: randomUUID(), late: randomUUID() };
const decks = { ana: randomUUID(), late: randomUUID() };

beforeAll(async () => {
  db = await createDatabase();
  const organizer = await db.account('organizer');
  [ana, late] = [await db.account('player'), await db.account('player')];
  await db.admin(
    `insert into tournaments(id, owner_id, name, format, planned_rounds, status, is_public)
     values ($1, $2, 'Liga', 'Commander', 3, 'activo', false)`,
    [tournament, organizer],
  );
  for (const [seat, deck, account] of [
    [seats.ana, decks.ana, ana],
    [seats.late, decks.late, late],
  ]) {
    await db.admin(
      'insert into players(id, tournament_id, name, profile_id) values ($1, $2, $3, $4)',
      [seat, tournament, seat.slice(0, 8), account],
    );
    // Sin enlace: es opcional.
    await db.as(account, 'insert into decks(id, profile_id, name) values ($1, $2, $3)', [
      deck,
      account,
      'Goblins',
    ]);
  }
});
afterAll(() => db.close());

const startRound = async (number: number, players: string[], status = 'activa') => {
  const [round, pod] = [randomUUID(), randomUUID()];
  await db.admin(
    `insert into rounds(id, tournament_id, number, status, seed, started_at)
     values ($1, $2, $3, $4::round_status, 1, case when $4 = 'borrador' then null else now() end)`,
    [round, tournament, number, status],
  );
  await db.admin('insert into pods(id, round_id, number) values ($1, $2, 1)', [pod, round]);
  for (const player of players)
    await db.admin('insert into pod_players(pod_id, player_id) values ($1, $2)', [pod, player]);
  return round;
};
const choose = (account: string, deck: string | null) =>
  db.as(account, 'select set_my_tournament_deck($1, $2)', [tournament, deck]);
const locked = async (account: string) =>
  (
    await db.as<{ deck_locked: boolean }>(
      account,
      'select deck_locked from get_my_player_tournaments()',
    )
  )[0].deck_locked;

describe('mazos', () => {
  it('el enlace es opcional, pero si se pone tiene que ser de un mazo', async () => {
    await expect(
      db.as(ana, "insert into decks(profile_id, name, url) values ($1, 'X', 'https://x.com')", [
        ana,
      ]),
    ).rejects.toThrow(/decks_url_source/);
  });

  it('el mazo queda fijo al empezar la primera ronda de cada quien', async () => {
    const draft = await startRound(1, [seats.ana], 'borrador');
    await choose(ana, decks.ana);
    expect(await locked(ana)).toBe(false);

    await db.admin("update rounds set status = 'activa', started_at = now() where id = $1", [
      draft,
    ]);
    expect(await locked(ana)).toBe(true);
    await expect(choose(ana, null)).rejects.toThrow(/already started/);

    // Quien llegó tarde todavía no jugó: puede elegir hasta que empiece la suya.
    expect(await locked(late)).toBe(false);
    await choose(late, decks.late);
    await startRound(2, [seats.ana, seats.late]);
    expect(await locked(late)).toBe(true);
    await expect(choose(late, null)).rejects.toThrow(/already started/);
  });

  it('con el torneo finalizado nadie lo cambia', async () => {
    await db.admin('delete from rounds where tournament_id = $1', [tournament]);
    expect(await locked(late)).toBe(false);
    await db.admin("update tournaments set status = 'finalizado' where id = $1", [tournament]);
    expect(await locked(late)).toBe(true);
  });
});
