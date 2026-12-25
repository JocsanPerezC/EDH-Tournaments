import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { useTournaments } from '@/state/TournamentContext';
import { setupDemoStore as setup } from '@/state/demoStoreProbe';
import { newEventDraft } from '@/domain/events';
import { saveDemoEvent } from '@/data/demoEvents';

// Modo demo: sin Supabase, los torneos viven en localStorage.
vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));

const storageKey = 'torneos-tcg.tournaments.v1';

describe('TournamentProvider en modo demo', () => {
  beforeEach(() => localStorage.clear());

  it('protege una jornada frente a jugadores manuales, cierre sin juego y borrado prematuro', async () => {
    const draft = newEventDraft();
    const eventId = saveDemoEvent(draft, []);
    const store = setup();
    const edition = store().tournaments.find((item) => item.eventId === eventId)!;
    expect(store().addPlayers(edition.id, ['Jugador']).added).toBe(0);
    act(() => store().updateTournament(edition.id, { status: 'finalizado' }));
    expect(store().tournaments.find((t) => t.id === edition.id)?.status).toBe('activo');
    expect(await store().removeTournament(edition.id)).toBe(false);
    saveDemoEvent({ ...draft, id: eventId, status: 'ended' }, store().tournaments);
    await act(async () => {
      expect(await store().removeTournament(edition.id)).toBe(true);
    });
    saveDemoEvent({ ...draft, id: eventId, status: 'active' }, store().tournaments);
    await act(async () => store().refreshTournaments());
    expect(store().tournaments.some((item) => item.eventId === eventId)).toBe(false);
  });

  it('guarda cada cambio en el navegador para que sobreviva a una recarga', () => {
    const store = setup();
    const demo = store().tournaments[0];
    expect(demo).toBeDefined();

    act(() => {
      store().addPlayers(demo.id, ['Nueva Jugadora']);
    });

    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as Array<{
      id: string;
      players: Array<{ name: string }>;
    }>;
    const savedDemo = saved.find((tournament) => tournament.id === demo.id);
    expect(savedDemo?.players.map((player) => player.name)).toContain('Nueva Jugadora');
  });

  it('crea torneos con kills activadas y primera sangre desactivada por defecto', async () => {
    const store = setup();
    let created: Awaited<ReturnType<ReturnType<typeof useTournaments>['createTournament']>>;

    await act(async () => {
      created = await store().createTournament({
        name: 'Liga',
        format: 'Commander',
        plannedRounds: 3,
        isPublic: true,
      });
    });

    expect(created!).toMatchObject({ tracksKills: true, tracksFirstBlood: false });
  });

  it('restaura los defaults de reglas al cargar un torneo local anterior', () => {
    localStorage.setItem(
      storageKey,
      JSON.stringify([
        {
          id: 'legacy',
          ownerId: 'owner',
          name: 'Anterior',
          format: 'Commander',
          information: '',
          plannedRounds: 3,
          status: 'activo',
          isPublic: true,
          publicSlug: 'anterior',
          maxPlayers: 32,
          maxTables: 8,
          players: [],
          rounds: [],
          createdAt: '',
        },
      ]),
    );

    const store = setup();
    expect(store().tournaments).toContainEqual(
      expect.objectContaining({
        id: 'legacy',
        tracksKills: true,
        tracksFirstBlood: false,
      }),
    );
  });

  it('guarda la forma de victoria solo en el ganador y si está habilitada', () => {
    const players = ['a', 'b', 'c'].map((id) => ({ id, name: id, active: true, tieBreaker: 0 }));
    const pod = { id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] };
    localStorage.setItem(
      storageKey,
      JSON.stringify([
        {
          id: 'casa',
          ownerId: 'owner',
          name: 'Reglas de la casa',
          format: 'Commander',
          information: '',
          plannedRounds: 3,
          status: 'activo',
          isPublic: true,
          publicSlug: 'casa',
          maxPlayers: 32,
          maxTables: 8,
          tracksKills: true,
          tracksWinMethod: true,
          winMethods: ['combo', 'poison'],
          players,
          rounds: [{ id: 'r1', number: 1, status: 'activa', seed: 1, pods: [pod] }],
          createdAt: '',
        },
      ]),
    );
    const store = setup();
    const save = (winMethod: 'combo' | 'combat') =>
      act(() => {
        store().savePod('casa', 'r1', 'pod', {
          ...pod,
          results: [
            { playerId: 'a', points: 3, kills: 0, outcome: 'win', winMethod },
            { playerId: 'b', points: 0, kills: 0, outcome: 'loss', winMethod: 'combo' },
            { playerId: 'c', points: 0, kills: 0, outcome: 'loss' },
          ],
        });
      });
    const results = () =>
      store().tournaments.find((item) => item.id === 'casa')!.rounds[0].pods[0].results!;

    save('combo');
    expect(results().map((result) => result.winMethod)).toEqual(['combo', undefined, undefined]);

    // "Combate" no está entre las formas habilitadas del torneo: no se guarda.
    save('combat');
    expect(results()[0].winMethod).toBeUndefined();
  });

  it('al terminar la ronda nombra las mesas sin resultado, y la última ronda se puede reabrir', () => {
    const players = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
      id,
      name: id,
      active: true,
      tieBreaker: 0,
    }));
    const done = (playerIds: string[]) =>
      playerIds.map((playerId, index) => ({
        playerId,
        points: index ? 0 : 3,
        kills: 0,
        outcome: index ? ('loss' as const) : ('win' as const),
      }));
    localStorage.setItem(
      storageKey,
      JSON.stringify([
        {
          id: 'liga',
          ownerId: 'owner',
          name: 'Liga',
          format: 'Commander',
          information: '',
          plannedRounds: 3,
          status: 'activo',
          isPublic: true,
          publicSlug: 'liga',
          maxPlayers: 32,
          maxTables: 8,
          tracksKills: true,
          players,
          rounds: [
            {
              id: 'r1',
              number: 1,
              status: 'activa',
              seed: 1,
              startedAt: new Date().toISOString(),
              pods: [
                { id: 'p1', number: 1, playerIds: ['a', 'b', 'c'], results: done(['a', 'b', 'c']) },
                { id: 'p2', number: 2, playerIds: ['d', 'e', 'f'] },
              ],
            },
          ],
          createdAt: '',
        },
      ]),
    );
    const store = setup();
    const round = () => store().tournaments.find((item) => item.id === 'liga')!.rounds[0];

    let error: string | undefined;
    act(() => {
      error = store().completeRound('liga', 'r1');
    });
    expect(error).toContain('2');
    expect(round().status).toBe('activa');

    act(() => {
      store().savePod('liga', 'r1', 'p2', {
        id: 'p2',
        number: 2,
        playerIds: ['d', 'e', 'f'],
        results: done(['d', 'e', 'f']),
      });
    });
    act(() => {
      error = store().completeRound('liga', 'r1');
    });
    expect(error).toBeUndefined();
    expect(round().status).toBe('completada');

    act(() => {
      error = store().reopenRound('liga', 'r1');
    });
    expect(error).toBeUndefined();
    expect(round().status).toBe('activa');
    expect(round().endedAt).toBeUndefined();
  });
});
