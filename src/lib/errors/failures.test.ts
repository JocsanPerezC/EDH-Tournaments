import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeBrowser, isNoise, requestFailure, watchedFetch } from '@/lib/errors/failures';

const base = 'https://proyecto.supabase.co';
const failure = (path: string, status: number, body: object | string = {}) =>
  requestFailure(
    'POST',
    base + path,
    status,
    typeof body === 'string' ? body : JSON.stringify(body),
  )?.message;

describe('requestFailure', () => {
  it('avisa permisos, funciones que faltan y caídas del servidor', () => {
    expect(
      failure('/rest/v1/rpc/save_event?x=1', 403, { code: '42501', message: 'permission denied' }),
    ).toBe('POST /rest/v1/rpc/save_event → 403: 42501 permission denied');
    expect(failure('/rest/v1/rpc/nueva', 404, { code: 'PGRST202' })).toContain('PGRST202');
    expect(failure('/auth/v1/token', 503, '<html>')).toBe('POST /auth/v1/token → 503');
    expect(failure('/auth/v1/signup', 429, { msg: 'email rate limit exceeded' })).toContain('429');
    expect(
      failure('/rest/v1/pods', 400, {
        code: '23514',
        message: 'new row violates check constraint "pods_table_check"',
      }),
    ).toBeDefined();
  });

  it('calla lo previsto y su propio aviso', () => {
    expect(failure('/rest/v1/rpc/join', 400, { code: 'P0001', message: 'Lleno' })).toBeUndefined();
    expect(failure('/rest/v1/profiles', 409, { code: '23505' })).toBeUndefined();
    expect(
      failure('/rest/v1/tournaments', 400, { code: '23514', message: 'Solo puedes tener 10' }),
    ).toBeUndefined();
    expect(failure('/rest/v1/players', 401, { code: 'PGRST301' })).toBeUndefined();
    expect(failure('/auth/v1/token', 400, { msg: 'Invalid login credentials' })).toBeUndefined();
    expect(failure('/rest/v1/rpc/report_app_error', 500)).toBeUndefined();
    expect(failure('/rest/v1/pods', 200)).toBeUndefined();
  });
});

describe('watchedFetch', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('avisa y deja la respuesta intacta para quien la pidió', async () => {
    const body = JSON.stringify({ code: '42501', message: 'permission denied' });
    vi.stubGlobal('fetch', async () => new Response(body, { status: 403 }));
    const onFailure = vi.fn();
    const response = await watchedFetch(onFailure)(`${base}/rest/v1/pods`, { method: 'PATCH' });
    expect(await response.text()).toBe(body);
    await vi.waitFor(() =>
      expect(onFailure).toHaveBeenCalledWith({
        message: 'PATCH /rest/v1/pods → 403: 42501 permission denied',
      }),
    );
  });
});

describe('isNoise', () => {
  it('descarta red, extensiones y objetos que ya avisó la petición', () => {
    expect(isNoise(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNoise({ code: '42501' })).toBe(true);
    const extension = new Error('x');
    extension.stack = 'at chrome-extension://abc/content.js:1';
    expect(isNoise(extension)).toBe(true);
    expect(isNoise(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(
      false,
    );
  });
});

describe('describeBrowser', () => {
  it('resume navegador y sistema', () => {
    expect(
      describeBrowser(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome · Android');
    expect(
      describeBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1',
      ),
    ).toBe('Safari · iOS');
  });
});
