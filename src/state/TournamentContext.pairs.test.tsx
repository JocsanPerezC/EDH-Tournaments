import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pairsOf, restingPlayers, unpairedPlayers } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import i18n from '@/i18n';
import { setupDemoStore } from '@/state/demoStoreProbe';

vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));

describe('Un torneo de parejas fijas en modo demo', () => {
  beforeEach(() => localStorage.clear());

  it('arma parejas, juega una ronda con una descansando y clasifica por pareja', async () => {
    const store = setupDemoStore();
    let id = '';
    let message: string | undefined;
    await act(async () => {
      id = (
        await store().createTournament({
          name: 'Dual',
          format: 'Dual Commander',
          fixedPairs: true,
          plannedRounds: 2,
          isPublic: true,
          players: ['Ana', 'Beto'],
          pairs: [['Ana', 'Beto']],
        })
      ).id;
    });
    const tournament = () => store().tournaments.find((item) => item.id === id)!;
    const playerId = (name: string) => tournament().players.find((item) => item.name === name)!.id;
    expect(pairsOf(tournament())).toHaveLength(1);

    let added: ReturnType<ReturnType<typeof store>['addPlayers']>;
    act(() => {
      added = store().addPlayers(id, ['Carla + Dani + Eva']);
    });
    expect(added!.added).toBe(0);
    expect(added!.error).toContain('Carla + Dani + Eva');
    act(() => {
      store().addPlayers(id, ['Carla + Dani', 'Eva', 'Fabi']);
    });
    expect(pairsOf(tournament())).toHaveLength(2);
    expect(unpairedPlayers(tournament()).map((player) => player.name)).toEqual(['Eva', 'Fabi']);

    // Con alguien sin pareja no hay ronda.
    await act(async () => {
      message = await store().generateRound(id);
    });
    expect(message).toBe(i18n.t('app.pairs.errors.unpaired'));
    act(() => {
      message = store().pairPlayers(id, [[playerId('Eva'), playerId('Fabi')]]);
    });
    expect(message).toBeUndefined();
    // Se separan y se vuelven a juntar mientras no hayan jugado.
    act(() => void store().separatePair(id, playerId('Eva')));
    expect(unpairedPlayers(tournament())).toHaveLength(2);
    act(() => void store().pairPlayers(id, [[playerId('Eva'), playerId('Fabi')]]));

    await act(async () => {
      message = await store().generateRound(id);
    });
    expect(message).toBeUndefined();
    const round = () => tournament().rounds[0];
    const [table, bye] = round().pods;
    expect([table.playerIds.length, bye.playerIds.length]).toEqual([4, 2]);
    const resting = restingPlayers(tournament(), round()).map((player) => player.id);
    act(() => store().swapPairs(id, round().id, resting[0], table.playerIds[0]));
    expect(round().pods[0].playerIds).toEqual(expect.arrayContaining(resting));

    act(() => void store().startRound(id, round().id));
    act(() => {
      message = store().separatePair(id, playerId('Ana'));
    });
    expect(message).toBe(i18n.t('app.pairs.errors.played'));
    const playing = round().pods[0];
    act(() =>
      store().savePod(id, round().id, playing.id, {
        ...playing,
        results: playing.playerIds.map((player, index) => ({
          playerId: player,
          points: index < 2 ? 3 : 0,
          kills: 0,
          outcome: index < 2 ? 'win' : 'loss',
        })),
      }),
    );
    // La pareja que descansa no bloquea el cierre y recibe su victoria.
    act(() => {
      message = store().completeRound(id, round().id);
    });
    expect(message).toBeUndefined();
    expect(standings(tournament()).map((row) => row.points)).toEqual([3, 3, 0]);

    // Retirar a una persona retira a su pareja.
    act(() => store().togglePlayer(id, playerId('Ana')));
    expect(
      tournament()
        .players.filter((player) => !player.active)
        .map((player) => player.name),
    ).toEqual(['Ana', 'Beto']);
  });
});
