import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type Row } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());
beforeEach(() => db.exec('delete from feedback'));

const send = (
  uid: string | null,
  message = 'Me gusta la app',
  { name = 'Ana', email = '', kind = 'idea' } = {},
) => db.as(uid, 'select send_feedback($1, $2, $3, $4)', [kind, message, name, email]);
const stored = () => db.admin<Row>('select * from feedback order by id');

describe('Comentarios', () => {
  it('sin cuenta llevan nombre; con cuenta no hace falta, y el correo es opcional', async () => {
    const player = await db.account('player');
    await send(null, '  Una idea para la app \n', { name: ' Ana ', email: ' ana@example.com ' });
    await send(player, 'No me carga', { name: '', kind: 'problem' });
    expect(await stored()).toMatchObject([
      {
        kind: 'idea',
        message: 'Una idea para la app',
        name: 'Ana',
        email: 'ana@example.com',
        profile_id: null,
      },
      { kind: 'problem', message: 'No me carga', name: null, email: null, profile_id: player },
    ]);
  });

  it('rechaza lo que no es válido', async () => {
    await expect(send(null, 'Hey')).rejects.toThrow('invalid_feedback');
    await expect(send(null, 'x'.repeat(1001))).rejects.toThrow('invalid_feedback');
    await expect(send(null, 'Una idea', { email: 'sin arroba' })).rejects.toThrow(
      'invalid_feedback',
    );
    await expect(send(null, 'Una idea', { kind: 'otro' })).rejects.toThrow('invalid_feedback');
    await expect(send(null, 'Una idea', { name: '  ' })).rejects.toThrow('invalid_feedback');
    await expect(send(null, 'Una idea', { name: 'x'.repeat(81) })).rejects.toThrow(
      'invalid_feedback',
    );
    expect(await stored()).toEqual([]);
  });

  it('limita los mensajes por día y borra los de hace más de un año', async () => {
    await send(null, 'Muy viejo');
    await db.admin("update feedback set created_at = now() - interval '13 months'");
    for (let n = 0; n < 50; n++) await send(null, `Mensaje ${n}`);
    await expect(send(null, 'Uno más')).rejects.toThrow('feedback_limit');
    const messages = await stored();
    expect(messages).toHaveLength(50);
    expect(messages[0].message).toBe('Mensaje 0');
  });

  it('solo un superadministrador los lee, los marca y los borra', async () => {
    const [admin, root] = [await db.account('admin'), await db.account('super_admin')];
    await send(null);
    const resolve = 'update feedback set resolved_at = now() returning id';
    const remove = 'delete from feedback returning id';
    for (const sql of ['select id from feedback', resolve, remove])
      expect(await db.as(admin, sql), sql).toEqual([]);
    await expect(db.as(root, "update feedback set message = 'cambiado'")).rejects.toThrow(
      'permission denied',
    );
    expect(await db.as(root, resolve)).toHaveLength(1);
    expect(await db.as(root, remove)).toHaveLength(1);
    for (const sql of ['select * from feedback', "insert into feedback (kind) values ('idea')"])
      await expect(db.as(null, sql), sql).rejects.toThrow('permission denied');
  });

  it('se borran con la cuenta que los envió', async () => {
    const player = await db.account('player');
    await send(player);
    await db.admin('delete from auth.users where id = $1', [player]);
    expect(await stored()).toEqual([]);
  });
});
