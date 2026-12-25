import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const migrations = new URL('../../supabase/migrations/', import.meta.url);

/**
 * Lo mínimo de Supabase que usan las migraciones: roles, `auth`, `storage` y `pg_cron`. Igual que
 * en Supabase, toda tabla o función nueva de `public` queda abierta a `anon` y `authenticated`
 * hasta que la migración les quite el permiso: así las pruebas detectan un REVOKE que falte.
 */
const supabase = `
create role anon; create role authenticated; create role service_role bypassrls;
create role supabase_auth_admin; create role supabase_admin;
create schema auth; create schema storage; create schema cron; create schema extensions;
create table auth.users(
  id uuid primary key, email text, raw_user_meta_data jsonb default '{}',
  raw_app_meta_data jsonb default '{}', email_confirmed_at timestamptz,
  created_at timestamptz default now(), last_sign_in_at timestamptz,
  encrypted_password text, phone text
);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_user::text $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create table storage.buckets(
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects(
  id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid, owner_id text
);
alter table storage.objects enable row level security;
create function storage.foldername(path text) returns text[] language sql
  as $$ select string_to_array(path, '/') $$;
create table cron.job(
  jobid bigserial, jobname text, schedule text, command text, active boolean default true
);
create function cron.schedule(a text, b text, c text) returns bigint language sql
  as $$ insert into cron.job(jobname, schedule, command) values (a, b, c) returning jobid $$;
create function cron.unschedule(a bigint) returns boolean language sql
  as $$ delete from cron.job where jobid = a returning true $$;
create function cron.unschedule(a text) returns boolean language sql
  as $$ delete from cron.job where jobname = a returning true $$;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
create publication supabase_realtime;
`;

export type Row = Record<string, unknown>;
export type Role = 'player' | 'organizer' | 'admin' | 'super_admin';

/** Base en memoria con todas las migraciones aplicadas en orden, como la de producción. */
export async function createDatabase() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(supabase);
  const files = readdirSync(migrations)
    .filter((file) => file.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = readFileSync(new URL(file, migrations), 'utf8')
      // PGlite no trae pg_cron: arriba hay un sustituto.
      .replace(/CREATE EXTENSION IF NOT EXISTS pg_cron;/i, '');
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
    }
  }

  /** Consulta como dueño de la base, sin RLS: para preparar datos y comprobar resultados. */
  const admin = async <T = Row>(sql: string, params: unknown[] = []) => {
    await db.query("select set_config('request.uid', '', false)");
    return (await db.query<T>(sql, params)).rows;
  };
  /** Consulta como la hace la app: con el rol de Supabase y la cuenta de la sesión (o sin ella). */
  const as = async <T = Row>(uid: string | null, sql: string, params: unknown[] = []) => {
    await db.query("select set_config('request.uid', $1, false)", [uid ?? '']);
    await db.exec('set role ' + (uid ? 'authenticated' : 'anon'));
    try {
      return (await db.query<T>(sql, params)).rows;
    } finally {
      await db.exec('reset role');
    }
  };

  let accounts = 0;
  /** Cuenta con su perfil y un rol ya confirmado. */
  const account = async (role: Role) => {
    const id = `00000000-0000-4000-8000-${String(++accounts).padStart(12, '0')}`;
    const nickname = `cuenta${accounts}`;
    await admin('insert into auth.users(id, email) values ($1, $2)', [
      id,
      `${nickname}@example.com`,
    ]);
    await admin(
      'insert into profiles(id, nickname) values ($1, $2) on conflict (id) do update set nickname = $2',
      [id, nickname],
    );
    await db.exec(`update profiles set role = '${role}', role_locked = true where id = '${id}'`);
    return id;
  };

  return {
    files,
    admin,
    as,
    account,
    exec: (sql: string) => db.exec(sql),
    close: () => db.close(),
  };
}
