import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase } from './database.ts';

let db: Awaited<ReturnType<typeof createDatabase>>;
beforeAll(async () => {
  db = await createDatabase();
});
afterAll(() => db.close());

/** Funciones propias (sin las de extensiones ni los disparadores) que un rol puede ejecutar. */
const callable = async (role: string, schema: string) =>
  (
    await db.admin<{ name: string }>(
      `select p.proname as name from pg_proc p
       where p.pronamespace = $2::regnamespace and p.prorettype <> 'trigger'::regtype
         and not exists (select from pg_depend d where d.objid = p.oid and d.deptype = 'e')
         and has_function_privilege($1, p.oid, 'execute')
       order by 1`,
      [role, schema],
    )
  ).map((row) => row.name);

describe('Permisos generales', () => {
  it('cada migración tiene su propia fecha', () => {
    const dates = db.files.map((file) => file.split('_')[0]);
    expect(new Set(dates).size).toBe(dates.length);
  });

  it('todas las tablas públicas tienen RLS', async () => {
    const open = await db.admin(
      `select relname from pg_class
       where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity`,
    );
    expect(open).toEqual([]);
  });

  it('toda función propia fija su search_path', async () => {
    const unsafe = await db.admin(
      `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'event_internal')
         and not exists (select from pg_depend d where d.objid = p.oid and d.deptype = 'e')
         and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)`,
    );
    expect(unsafe).toEqual([]);
  });

  // Si agregas una función y esta prueba falla, le falta `REVOKE ALL ... FROM PUBLIC, anon`.
  // Súmala a la lista solo si de verdad debe poder usarla alguien sin cuenta.
  it('sin sesión solo se pueden llamar las funciones previstas', async () => {
    expect(await callable('anon', 'public')).toEqual([
      'available_nickname',
      'delete_tournament', // Respeta RLS: sin sesión no borra nada.
      'generate_tournament_join_code',
      'get_event',
      'get_joinable_tournament',
      'get_my_player_tournament_results', // Las get_my_* exigen una cuenta de jugador.
      'get_my_player_win_methods',
      'get_my_player_win_times',
      'get_my_recent_results',
      'get_public_profile',
      'get_public_tournament',
      'get_public_venue',
      'is_admin',
      'is_nickname_available',
      'is_organizer',
      'is_super_admin',
      'is_tournament_owner',
      'masked_ip',
      'record_legal_consent',
      'report_app_error', // Limitada, y solo escribe: ver errores.test.ts.
      'save_tournament_snapshot', // Respeta RLS.
      'send_feedback', // Limitada, y solo escribe: ver comentarios.test.ts.
      'set_my_tournament_deck',
      'tournament_deck_locked',
    ]);
  });

  it('las tareas programadas no se pueden llamar desde la app', async () => {
    const functions = await callable('authenticated', 'public');
    expect(functions).not.toContain('finalize_idle_tournaments');
    expect(functions).not.toContain('complete_expired_rounds');
    // pg_cron las ejecuta como dueño de la base.
    await db.admin('select finalize_idle_tournaments(), complete_expired_rounds()');
  });

  it('las funciones internas de eventos no se pueden llamar desde la app', async () => {
    // Las políticas de tournaments la usan para saber si la sede sigue publicada.
    expect(await callable('anon', 'event_internal')).toEqual(['venue_published']);
    expect(await callable('authenticated', 'event_internal')).toEqual(['venue_published']);
  });

  it('sin sesión no se lee ninguna tabla privada', async () => {
    const player = await db.account('player');
    await db.admin(
      "insert into decks(profile_id, name, url) values ($1, 'Mazo', 'https://moxfield.com/decks/abc')",
      [player],
    );
    for (const table of ['profiles', 'decks', 'login_accesses', 'tournament_join_links', 'players'])
      expect(await db.as(null, `select * from ${table}`), table).toEqual([]);
    for (const table of ['events', 'venues', 'admin_audit_log', 'failed_login_attempts'])
      await expect(db.as(null, `select * from ${table}`), table).rejects.toThrow(
        'permission denied',
      );
  });
});

describe('Cuentas y roles', () => {
  it('cada quien ve y edita solo su perfil', async () => {
    const [one, two] = [await db.account('player'), await db.account('organizer')];
    expect(await db.as(one, 'select id from profiles')).toEqual([{ id: one }]);
    expect(
      await db.as(one, "update profiles set display_name = 'Otro' where id = $1 returning id", [
        two,
      ]),
    ).toEqual([]);
  });

  it('nadie se cambia el rol ni se quita una suspensión', async () => {
    const player = await db.account('player');
    for (const change of ["role = 'super_admin'", 'role_locked = false', 'suspended_at = null'])
      await expect(
        db.as(player, `update profiles set ${change} where id = $1`, [player]),
        change,
      ).rejects.toThrow('permission denied');
    await expect(db.as(player, "select complete_signup_role('organizer')")).rejects.toThrow(
      'already assigned',
    );
  });

  it('una cuenta nueva solo puede elegir jugador u organizador', async () => {
    const id = await db.account('player');
    await db.admin('update profiles set role_locked = false where id = $1', [id]);
    await expect(db.as(id, "select complete_signup_role('admin')")).rejects.toThrow('Invalid');
    await db.as(id, "select complete_signup_role('organizer')");
    expect(await db.as(id, 'select role from profiles')).toEqual([{ role: 'organizer' }]);
  });

  it('solo un superadministrador cambia roles, y nunca el suyo', async () => {
    const [player, admin, root] = [
      await db.account('player'),
      await db.account('admin'),
      await db.account('super_admin'),
    ];
    const change = (actor: string, target: string, role: string) =>
      db.as(actor, 'select set_profile_role($1, $2)', [target, role]);
    await expect(change(admin, player, 'admin')).rejects.toThrow('Only a super administrator');
    await expect(change(root, root, 'player')).rejects.toThrow('their own role');
    await expect(change(root, player, 'super_admin')).rejects.toThrow('only be assigned');
    await change(root, player, 'organizer');
    expect(await db.as(player, 'select role from profiles')).toEqual([{ role: 'organizer' }]);
  });

  it('el registro de actividad solo lo lee administración y nadie lo edita', async () => {
    const [organizer, admin] = [await db.account('organizer'), await db.account('admin')];
    const read = 'select count(*)::int as total from admin_audit_log';
    expect(await db.as(organizer, read)).toEqual([{ total: 0 }]);
    const [{ total }] = await db.as<{ total: number }>(admin, read);
    expect(total).toBeGreaterThan(0);
    await expect(db.as(admin, 'delete from admin_audit_log')).rejects.toThrow('permission denied');
  });
});
