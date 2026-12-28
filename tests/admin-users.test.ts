import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../supabase/functions/admin-users/handler.ts';

/**
 * Edge Function `admin-users`: quién puede hacer qué. Supabase es un sustituto que responde según
 * la tabla y anota lo que se habría cambiado.
 */

type ClientOptions = { global: { headers: { Authorization: string } } };
type Profile = { role: string; nickname: string };
const fake = vi.hoisted(() => ({
  profiles: {} as Record<string, Profile>,
  /** Cambios pedidos a la base, a Auth o a Storage. */
  writes: [] as string[],
}));

vi.mock('@supabase/supabase-js', () => {
  const table = (name: string) => {
    let id = '';
    const result = () => ({ data: fake.profiles[id] ?? null, error: null, count: 0 });
    const query: Record<string, unknown> = {
      eq: (column: string, value: string) => {
        if (column === 'id') id = value;
        return query;
      },
      single: () => {
        const { data } = result();
        return Promise.resolve({ data, error: data ? null : new Error('sin fila') });
      },
      maybeSingle: () => Promise.resolve(result()),
      then: (done: (value: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null, count: 0 }).then(done),
    };
    for (const step of ['select', 'in', 'not', 'neq', 'gte', 'lt', 'ilike', 'order'])
      query[step] = () => query;
    for (const change of ['insert', 'update', 'delete'])
      query[change] = () => {
        fake.writes.push(`${name}.${change}`);
        return query;
      };
    return query;
  };
  const authWrite = (name: string) => () => {
    fake.writes.push(`auth.${name}`);
    return Promise.resolve({ data: { user: { id: 'nueva' } }, error: null });
  };
  return {
    createClient: (_url: string, _key: string, options?: ClientOptions) => ({
      from: table,
      rpc: () => Promise.resolve({ data: null, error: null }),
      storage: {
        from: () => ({ list: () => Promise.resolve({ data: [], error: null }) }),
      },
      auth: {
        // Auth reconoce los tokens de las cuentas que existen; los demás no son válidos.
        getUser: () => {
          const id = claims(options?.global.headers.Authorization ?? '')?.sub;
          return Promise.resolve(
            id && fake.profiles[id]
              ? { data: { user: { id } }, error: null }
              : { data: { user: null }, error: new Error('invalid') },
          );
        },
        admin: {
          listUsers: () => Promise.resolve({ data: { users: [] }, error: null }),
          getUserById: () => Promise.resolve({ data: { user: { email: 'ana@correo.com' } } }),
          createUser: authWrite('createUser'),
          updateUserById: authWrite('updateUserById'),
          deleteUser: authWrite('deleteUser'),
        },
      },
    }),
  };
});

function claims(token: string): { sub?: string } | undefined {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as { sub: string };
  } catch {
    return undefined;
  }
}
const tokenFor = (sub: string) =>
  `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.x`;

async function call(body: Record<string, unknown>, token?: string) {
  const response = await handleRequest(
    new Request('https://ejemplo.test', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(body),
    }),
  );
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

const account = { displayName: 'Ana', nickname: 'Anita', email: 'a@b.co', password: 'secreta12' };
/** Todo lo que solo puede hacer la superadministración. */
const adminActions = [
  { action: 'list' },
  { action: 'history', id: 'jugador' },
  { action: 'create', ...account, role: 'player' },
  { action: 'update', id: 'jugador', ...account, role: 'admin' },
  { action: 'suspend', id: 'jugador' },
  { action: 'unsuspend', id: 'jugador' },
  { action: 'delete', id: 'jugador' },
];

beforeEach(() => {
  vi.stubGlobal('Deno', { env: { get: () => 'valor' } });
  fake.writes = [];
  fake.profiles = {
    root: { role: 'super_admin', nickname: 'Root' },
    otro: { role: 'super_admin', nickname: 'Otro' },
    admin: { role: 'admin', nickname: 'Admin' },
    jugador: { role: 'player', nickname: 'Jugador' },
  };
});

describe.each(adminActions)('acción $action', (body) => {
  const refused = async (message: string, token?: string) => {
    expect(await call(body, token)).toEqual({ status: 400, body: { error: message } });
    expect(fake.writes).toEqual([]);
  };

  it('exige una sesión válida', async () => {
    await refused('No autorizado');
    await refused('No autorizado', 'cualquier-cosa');
    await refused('No autorizado', tokenFor('no-existe'));
  });

  it('solo la hace un superadministrador', async () => {
    for (const id of ['jugador', 'admin'])
      await refused('Solo un super administrador puede gestionar cuentas', tokenFor(id));
  });

  it('la hace un superadministrador', async () => {
    expect((await call(body, tokenFor('root'))).status).toBe(200);
  });
});

describe('límites de la superadministración', () => {
  const root = tokenFor('root');

  it('no se cambia a sí misma ni a otra cuenta de superadministración', async () => {
    for (const action of ['update', 'suspend', 'delete'])
      for (const [id, message] of [
        ['root', /tu propia cuenta/],
        ['otro', /Otro superadministrador/],
      ] as const) {
        const { status, body } = await call({ action, id, ...account, role: 'player' }, root);
        expect(status).toBe(400);
        expect(body.error).toMatch(message);
      }
    expect(fake.writes).toEqual([]);
  });

  it('no puede dar el rol de superadministrador', async () => {
    for (const body of [{ action: 'create' }, { action: 'update', id: 'jugador' }])
      expect((await call({ ...body, ...account, role: 'super_admin' }, root)).status).toBe(400);
    expect(fake.writes).toEqual([]);
  });

  it('rechaza una acción desconocida', async () => {
    expect((await call({ action: 'otra' }, root)).body).toEqual({ error: 'Acción no válida' });
  });
});

describe('lo que no es de administración', () => {
  it('cada cuenta elimina solo la suya, y tiene que confirmarlo', async () => {
    const token = tokenFor('jugador');
    expect((await call({ action: 'delete-self', confirmation: 'sí' }, token)).status).toBe(400);
    expect(fake.writes).toEqual([]);
    expect((await call({ action: 'delete-self', confirmation: 'ELIMINAR' }, token)).status).toBe(
      200,
    );
    expect(fake.writes).toContain('auth.deleteUser');
  });

  it('un correo que no parece correo responde igual y no guarda nada', async () => {
    expect((await call({ action: 'log-login-failure', email: 'x' })).body).toEqual({ ok: true });
    expect(fake.writes).toEqual([]);
  });
});

it('la función usa una versión exacta de cada dependencia', () => {
  const folder = new URL('../supabase/functions/admin-users/', import.meta.url);
  const { imports } = JSON.parse(readFileSync(new URL('deno.json', folder), 'utf8')) as {
    imports: Record<string, string>;
  };
  for (const source of Object.values(imports)) expect(source).toMatch(/^npm:.+@\d+\.\d+\.\d+$/);
});
