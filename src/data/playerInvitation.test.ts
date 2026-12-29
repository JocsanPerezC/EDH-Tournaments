import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openTournamentInvitation } from '@/data/playerRepository';

const base = vi.hoisted(() => ({
  token: null as string | null,
  code: null as string | null,
  created: 0,
}));
vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: true,
  loadSupabase: async () => ({
    rpc: async (name: string) => {
      if (name === 'get_tournament_join_link') return { data: base.token, error: null };
      if (name === 'get_tournament_join_code') return { data: base.code, error: null };
      base.created++;
      base.token = `token-${base.created}`;
      base.code = `CODE0${base.created}`;
      return { data: base.token, error: null };
    },
  }),
}));

describe('openTournamentInvitation', () => {
  beforeEach(() => Object.assign(base, { token: null, code: null, created: 0 }));

  it('dos aperturas seguidas crean un solo código', async () => {
    const [first, second] = await Promise.all([
      openTournamentInvitation('t1', true),
      openTournamentInvitation('t1', true),
    ]);
    expect(base.created).toBe(1);
    expect(first).toEqual({ token: 'token-1', code: 'CODE01' });
    expect(second).toEqual(first);
  });

  it('devuelve el vigente sin crear otro', async () => {
    Object.assign(base, { token: 'viejo', code: 'VIEJO1' });
    expect(await openTournamentInvitation('t1', true)).toEqual({ token: 'viejo', code: 'VIEJO1' });
    expect(base.created).toBe(0);
  });

  it('sin código, solo lo crea si se pide', async () => {
    expect(await openTournamentInvitation('t1', false)).toBeUndefined();
    expect(base.created).toBe(0);
  });
});
