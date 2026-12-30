import { describe, expect, it, vi } from 'vitest';
import { loadOwnerTournaments } from '@/data/tournamentRepository';

const pod = (number: number) => ({ id: `pod-${number}`, number, pod_players: [], pod_results: [] });
const round = (number: number, tables: number[]) => ({
  id: `round-${number}`,
  number,
  status: 'activa',
  seed: 1,
  pods: tables.map(pod),
});

vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: true,
  loadSupabase: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          order: async () => ({
            data: [{ id: 't', players: [], rounds: [round(2, [3, 1, 2]), round(1, [2, 1])] }],
            error: null,
          }),
        }),
      }),
    }),
  }),
}));

describe('loadOwnerTournaments', () => {
  it('ordena las rondas y sus mesas por número, vengan como vengan de la base', async () => {
    const [tournament] = await loadOwnerTournaments('owner');
    expect(tournament.rounds.map((item) => item.pods.map((table) => table.number))).toEqual([
      [1, 2],
      [1, 2, 3],
    ]);
  });
});
