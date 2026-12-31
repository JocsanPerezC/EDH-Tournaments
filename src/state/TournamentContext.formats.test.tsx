import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FORMATS, winnerCounts } from '@/domain/formats';
import { PAIRS_FORMAT } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import type { Pod } from '@/domain/types';
import { setupDemoStore } from '@/state/demoStoreProbe';

vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));

const players = ['Ana', 'Beto', 'Caro', 'Dani', 'Eva', 'Fabi', 'Gus', 'Hugo'];
const cases = FORMATS.flatMap((format) =>
  [false, true].flatMap((freeTables) =>
    (format === PAIRS_FORMAT ? [false, true] : [false]).map((fixedPairs) => ({
      format,
      freeTables,
      fixedPairs,
    })),
  ),
);

it('en Dual Commander no se genera la ronda con impares, y con seis descansan dos', async () => {
  localStorage.clear();
  const store = setupDemoStore();
  let id = '';
  await act(async () => {
    ({ id } = await store().createTournament({
      name: 'Dual',
      format: PAIRS_FORMAT,
      plannedRounds: 2,
      isPublic: true,
      players: players.slice(0, 7),
    }));
  });
  const tournament = () => store().tournaments.find((item) => item.id === id)!;
  let message: string | undefined;
  const generate = () =>
    act(async () => {
      message = await store().generateRound(id);
    });
  await generate();
  expect(message).toContain('7');
  expect(tournament().rounds).toHaveLength(0);

  act(() => store().togglePlayer(id, tournament().players[6].id));
  await generate();
  expect(message).toBeUndefined();
  const [table, bye] = tournament().rounds[0].pods;
  expect([table.playerIds.length, bye.playerIds.length]).toEqual([4, 2]);
  const { id: roundId } = tournament().rounds[0];
  act(() => void store().startRound(id, roundId));
  act(() => {
    store().savePod(id, roundId, table.id, {
      ...table,
      results: table.playerIds.map((playerId, index) => ({
        playerId,
        points: index < 2 ? 3 : 0,
        kills: 0,
        outcome: index < 2 ? 'win' : 'loss',
      })),
    });
  });
  act(() => {
    message = store().completeRound(id, roundId);
  });
  expect(message).toBeUndefined();
  expect(standings(tournament()).filter((row) => row.points === 3)).toHaveLength(4);
});

describe('Cada formato se juega de principio a fin', () => {
  beforeEach(() => localStorage.clear());

  it.each(cases)(
    '$format · mesas libres: $freeTables · parejas fijas: $fixedPairs',
    async ({ format, freeTables, fixedPairs }) => {
      const store = setupDemoStore();
      let id = '';
      await act(async () => {
        ({ id } = await store().createTournament({
          name: format,
          format,
          freeTables,
          fixedPairs,
          plannedRounds: 1,
          isPublic: true,
          players,
          pairs: fixedPairs
            ? [0, 2, 4, 6].map((at) => [players[at], players[at + 1]] as [string, string])
            : [],
        }));
      });
      const tournament = () => store().tournaments.find((item) => item.id === id)!;
      let message: string | undefined;
      await act(async () => {
        if (freeTables) {
          const seats = tournament().players.map((player) => player.id);
          message = await store().armTable(id, seats.slice(0, 4));
          message ??= await store().armTable(id, seats.slice(4));
        } else message = await store().generateRound(id);
      });
      expect(message).toBeUndefined();
      if (!freeTables) act(() => void store().startRound(id, tournament().rounds[0].id));

      const winners = winnerCounts(format, 4)[0];
      const play = (roundId: string, pod: Pod) =>
        act(() => {
          store().savePod(id, roundId, pod.id, {
            ...pod,
            results: pod.playerIds.map((playerId, index) => ({
              playerId,
              points: index < winners ? 3 : 0,
              kills: 0,
              outcome: index < winners ? 'win' : 'loss',
            })),
          });
        });
      const tables = tournament().rounds.flatMap((round) =>
        round.pods.map((pod) => ({ round: round.id, pod })),
      );
      expect(tables.map(({ pod }) => pod.playerIds.length)).toEqual([4, 4]);
      for (const { round, pod } of tables) play(round, pod);
      if (!freeTables)
        act(() => {
          message = store().completeRound(id, tournament().rounds[0].id);
        });
      expect(message).toBeUndefined();
      expect(tournament().rounds.every((round) => round.status === 'completada')).toBe(true);

      const rows = standings(tournament());
      expect(rows).toHaveLength(fixedPairs ? 4 : 8);
      expect(rows.filter((row) => row.points === 3)).toHaveLength(fixedPairs ? 2 : winners * 2);
      expect(rows[0].rank).toBe(1);
    },
  );
});
