import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type Row } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());
beforeEach(() => db.exec('delete from app_errors'));

const report = (uid: string | null, message: string, route = '/dashboard', stack = '') =>
  db.as(uid, "select report_app_error('script', $1, $2, $3, 'abc1234', 'Chrome')", [
    message,
    stack,
    route,
  ]);
const stored = () => db.admin<Row>('select * from app_errors order by id');

describe('Errores de la app', () => {
  it('agrupa los iguales y recuerda la última cuenta, aunque luego falle sin sesión', async () => {
    const player = await db.account('player');
    await report(player, 'Falla en la mesa 3');
    await report(null, 'Falla en la mesa 12');
    await report(null, 'Falla en la mesa 12', '/perfil');
    const errors = await stored();
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatchObject({ occurrences: 2, last_profile_id: player });
    expect(errors[1]).toMatchObject({ occurrences: 1, last_profile_id: null });
  });

  it('no guarda correos, identificadores, tokens ni códigos', async () => {
    await report(
      null,
      'Falla ana.perez+x@example.com 0b9e8a52-1111-4222-8333-444455556666 eyJhbGciOi.abc.def',
      '/unirse/CODIGO123',
      'at https://sitio.app/assets/a.js?token=secreto:1:2\nat /t/mi-torneo',
    );
    const [error] = await stored();
    expect(error).toMatchObject({
      message: 'Falla [correo] [id] [token]',
      route: '/unirse/[id]',
      stack: 'at https://sitio.app/assets/a.js\nat /t/[id]',
    });
  });

  it('limita los errores nuevos por día, pero sigue contando los conocidos', async () => {
    const letters = (n: number) => String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26));
    for (let n = 0; n < 105; n++) await report(null, `Falla ${letters(n)}`);
    await report(null, 'Falla aa');
    const errors = await stored();
    expect(errors).toHaveLength(100);
    expect(errors[0].occurrences).toBe(2);
  });

  it('borra lo que lleva 90 días sin pasar', async () => {
    await report(null, 'Vieja');
    await db.admin("update app_errors set last_seen_at = now() - interval '91 days'");
    await report(null, 'Nueva');
    expect((await stored()).map((error) => error.message)).toEqual(['Nueva']);
  });

  it('solo un superadministrador los lee y resuelve; si se repiten, se reabren', async () => {
    const [admin, root] = [await db.account('admin'), await db.account('super_admin')];
    await report(null, 'Falla');
    const resolve = 'update app_errors set resolved_at = now() returning id';
    expect(await db.as(admin, 'select id from app_errors')).toEqual([]);
    expect(await db.as(admin, resolve)).toEqual([]);
    expect(await db.as(root, resolve)).toHaveLength(1);
    await report(null, 'Falla');
    expect((await stored())[0].resolved_at).toBeNull();
    for (const sql of ["update app_errors set message = 'x'", 'delete from app_errors'])
      await expect(db.as(root, sql), sql).rejects.toThrow('permission denied');
    await expect(db.as(null, 'select * from app_errors')).rejects.toThrow('permission denied');
  });

  it('una cuenta eliminada deja el error sin dueño', async () => {
    const player = await db.account('player');
    await report(player, 'Falla');
    await db.admin('delete from auth.users where id = $1', [player]);
    expect((await stored())[0].last_profile_id).toBeNull();
  });
});
