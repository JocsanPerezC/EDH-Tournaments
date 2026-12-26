import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDatabase, type Row } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());

it('los accesos se borran a los 90 días y del último queda solo la fecha', async () => {
  const [active, away] = [await db.account('player'), await db.account('player')];
  const access = (account: string, days: number) =>
    db.admin(
      `insert into login_accesses(account_id, accessed_at, ip_address, country, city, browser)
       values ($1, now() - make_interval(days => $2), '203.0.113.7', 'CR', 'Quesada', 'Chrome')`,
      [account, days],
    );
  for (const days of [120, 89, 1]) await access(active, days);
  for (const days of [200, 100]) await access(away, days);
  await db.admin(
    `insert into failed_login_attempts(attempted_at, email_hash, email_masked, ip_address, country,
       city, browser, operating_system, device_type)
     select now() - make_interval(days => d), 'x', 'a***@b.co', '203.0.113.7', 'CR', '', '', '', ''
     from unnest(array[91, 89]) d`,
  );
  await db.admin('select purge_login_records()');
  await db.admin('select purge_login_records()'); // Repetirla no borra nada más.

  const saved = (account: string) =>
    db.admin<Row>(
      `select extract(day from now() - accessed_at)::int as days, host(ip_address) as ip, city, browser
       from login_accesses where account_id = $1 order by accessed_at`,
      [account],
    );
  expect(await saved(active)).toEqual([
    { days: 89, ip: '203.0.113.7', city: 'Quesada', browser: 'Chrome' },
    { days: 1, ip: '203.0.113.7', city: 'Quesada', browser: 'Chrome' },
  ]);
  expect(await saved(away)).toEqual([
    { days: 100, ip: null, city: 'Ubicación no disponible', browser: 'Navegador no disponible' },
  ]);
  expect(await db.admin('select id from failed_login_attempts')).toHaveLength(1);
});

it('solo la tarea programada los borra', async () => {
  for (const account of [null, await db.account('super_admin')])
    await expect(db.as(account, 'select purge_login_records()')).rejects.toThrow(
      'permission denied',
    );
  expect(
    await db.admin("select command from cron.job where jobname = 'purge-login-records'"),
  ).toEqual([{ command: 'select public.purge_login_records()' }]);
});
