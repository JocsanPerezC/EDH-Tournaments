import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDatabase, type Row } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());

it('a los 90 días se borra solo la IP de los accesos', async () => {
  const account = await db.account('player');
  for (const days of [120, 100, 89, 1])
    await db.admin(
      `insert into login_accesses(account_id, accessed_at, ip_address, country, city, browser)
       values ($1, now() - make_interval(days => $2), '203.0.113.7', 'CR', 'Quesada', 'Chrome')`,
      [account, days],
    );
  await db.admin(
    `insert into failed_login_attempts(attempted_at, email_hash, email_masked, ip_address, country,
       city, browser, operating_system, device_type)
     select now() - make_interval(days => d), 'x', 'a***@b.co', '203.0.113.7', 'CR', '', '', '', ''
     from unnest(array[91, 89]) d`,
  );
  await db.admin('select purge_login_records()');

  const saved = await db.admin<Row>(
    `select extract(day from now() - accessed_at)::int as days, host(ip_address) as ip, country, city, browser
     from login_accesses where account_id = $1 order by accessed_at`,
    [account],
  );
  const place = { country: 'CR', city: 'Quesada', browser: 'Chrome' };
  expect(saved).toEqual([
    { days: 120, ip: null, ...place },
    { days: 100, ip: null, ...place },
    { days: 89, ip: '203.0.113.7', ...place },
    { days: 1, ip: '203.0.113.7', ...place },
  ]);
  expect(await db.admin('select id from failed_login_attempts')).toHaveLength(1);
});

it('solo la tarea programada hace la limpieza', async () => {
  for (const account of [null, await db.account('super_admin')])
    await expect(db.as(account, 'select purge_login_records()')).rejects.toThrow(
      'permission denied',
    );
  expect(
    await db.admin("select command from cron.job where jobname = 'purge-login-records'"),
  ).toEqual([{ command: 'select public.purge_login_records()' }]);
});
