import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Round } from '@/domain/types';
import type { useTournaments } from '@/state/TournamentContext';
import { setupDemoStore as setup } from '@/state/demoStoreProbe';
import i18n from '@/i18n';

// Modo demo: sin Supabase, los torneos viven en localStorage.
vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));

const storageKey = 'torneos-tcg.tournaments.v1';
const errorText = (key: string) => i18n.t(`app.tournament.errors.${key}`);

/** Gana el primero de cada mesa; los demás pierden. */
const results = (playerIds: string[]) =>
  playerIds.map((playerId, index) => ({
    playerId,
    points: index ? 0 : 3,
    kills: index ? 0 : 1,
    outcome: index ? ('loss' as const) : ('win' as const),
  }));

describe('Un torneo completo en modo demo', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('crea, inscribe, juega todas las rondas sin repetir rivales y finaliza', async () => {
    const store = setup();
    const names = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Felipe', 'Gabriela', 'Hugo'];
    let id = '';
    await act(async () => {
      id = (
        await store().createTournament({
          name: 'Liga del sábado',
          format: 'Commander',
          plannedRounds: 2,
          isPublic: true,
          players: names,
        })
      ).id;
    });
    const tournament = () => store().tournaments.find((item) => item.id === id)!;
    let message: string | undefined;

    // Inscripción: los repetidos (sin importar mayúsculas) se avisan y no se agregan.
    let added: ReturnType<ReturnType<typeof useTournaments>['addPlayers']>;
    act(() => {
      added = store().addPlayers(id, ['Iván', 'ana', '  ']);
    });
    expect(added!).toMatchObject({ added: 1, duplicate: 'ana' });
    expect(tournament().players).toHaveLength(9);

    const playRound = async (number: number) => {
      await act(async () => {
        message = await store().generateRound(id);
      });
      expect(message).toBeUndefined();
      const round = tournament().rounds[number - 1];
      expect(round).toMatchObject({ number, status: 'borrador' });
      // Todos los activos juegan, una sola vez, en mesas de 3 a 5.
      const seated = round.pods.flatMap((pod) => pod.playerIds);
      expect(new Set(seated).size).toBe(9);
      expect(seated).toHaveLength(9);
      for (const pod of round.pods) expect(pod.playerIds.length).toBeGreaterThanOrEqual(3);

      // No se termina una ronda sin iniciar ni se inicia dos veces.
      act(() => {
        message = store().completeRound(id, round.id);
      });
      expect(message).toBe(errorText('startFirst'));
      act(() => {
        message = store().startRound(id, round.id);
      });
      expect(message).toBeUndefined();
      expect(tournament().rounds[number - 1].startedAt).toBeDefined();
      act(() => {
        message = store().startRound(id, round.id);
      });
      expect(message).toBeDefined();

      // Una mesa sin resultados no se guarda; con resultados, sí.
      const [first, ...rest] = round.pods;
      act(() => {
        message = store().savePod(id, round.id, first.id, { ...first, results: [] });
      });
      expect(tournament().rounds[number - 1].pods[0].results).toBeUndefined();
      for (const pod of [first, ...rest])
        act(() => {
          store().savePod(id, round.id, pod.id, { ...pod, results: results(pod.playerIds) });
        });
      act(() => {
        message = store().completeRound(id, round.id);
      });
      expect(message).toBeUndefined();
      expect(tournament().rounds[number - 1]).toMatchObject({ status: 'completada' });
      return round;
    };

    const first = await playRound(1);
    // Con la ronda 1 cerrada, la 2 se arma sin repetir rivales (con 9 jugadores es posible).
    const second = await playRound(2);
    const rivals = new Set(
      first.pods.flatMap((pod) =>
        pod.playerIds.flatMap((a) => pod.playerIds.filter((b) => a < b).map((b) => `${a}|${b}`)),
      ),
    );
    const repeats = second.pods.flatMap((pod) =>
      pod.playerIds.flatMap((a) =>
        pod.playerIds.filter((b) => a < b && rivals.has(`${a}|${b}`)).map((b) => `${a}|${b}`),
      ),
    );
    expect(repeats).toEqual([]);

    // Terminar la última ronda deja marcado el torneo para ir a la clasificación.
    expect(sessionStorage.getItem('torneos-tcg.completed-tournament')).toBe(id);

    // Clasificación: cada jugador aparece una vez, ordenada por puntos.
    const rows = store().standingsFor(id);
    expect(rows).toHaveLength(9);
    expect(rows.map((row) => row.points)).toEqual(
      [...rows.map((row) => row.points)].sort((a, b) => b - a),
    );
    expect(rows.reduce((total, row) => total + row.points, 0)).toBe(3 * 6);

    // Todas las rondas planificadas: no hay otra; finalizado, es solo de lectura.
    await act(async () => {
      message = await store().generateRound(id);
    });
    expect(message).toBe(errorText('allRounds'));
    act(() => {
      store().updateTournament(id, { status: 'finalizado' });
    });
    await act(async () => {
      message = await store().generateRound(id);
    });
    expect(message).toBe(errorText('readOnly'));

    // Todo queda guardado en el navegador.
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as Array<{
      id: string;
      status: string;
      rounds: unknown[];
    }>;
    expect(saved.find((item) => item.id === id)).toMatchObject({
      status: 'finalizado',
      rounds: [expect.anything(), expect.anything()],
    });
  });

  it('en una ronda en borrador mueve jugadores entre mesas dentro de los límites y la puede borrar', async () => {
    const store = setup();
    let id = '';
    await act(async () => {
      id = (
        await store().createTournament({
          name: 'Mesas',
          format: 'Commander',
          plannedRounds: 3,
          isPublic: true,
          players: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
        })
      ).id;
    });
    const tournament = () => store().tournaments.find((item) => item.id === id)!;
    await act(async () => {
      await store().generateRound(id);
    });
    const round = tournament().rounds[0];
    // 7 jugadores: una mesa de 4 y otra de 3.
    const big = round.pods.find((pod) => pod.playerIds.length === 4)!;
    const small = round.pods.find((pod) => pod.playerIds.length === 3)!;
    let message: string | undefined;

    act(() => {
      message = store().movePlayer(id, round.id, small.playerIds[0], big.id);
    });
    expect(message).toBe(errorText('tableMinimum'));

    act(() => {
      message = store().movePlayer(id, round.id, big.playerIds[0], small.id);
    });
    expect(message).toBeUndefined();
    const pods = tournament().rounds[0].pods;
    expect(pods.find((pod) => pod.id === small.id)!.playerIds).toContain(big.playerIds[0]);
    expect(pods.map((pod) => pod.playerIds.length).sort()).toEqual([3, 4]);

    act(() => {
      message = store().deleteLastRound(id);
    });
    expect(message).toBeUndefined();
    expect(tournament().rounds).toHaveLength(0);
    act(() => {
      message = store().deleteLastRound(id);
    });
    expect(message).toBe(errorText('noRounds'));
  });

  it('no deja quitar a un jugador que ya jugó ni generar rondas con menos de tres activos', async () => {
    const store = setup();
    let id = '';
    await act(async () => {
      id = (
        await store().createTournament({
          name: 'Pocos',
          format: 'Commander',
          plannedRounds: 2,
          isPublic: true,
          players: ['A', 'B', 'C'],
        })
      ).id;
    });
    const tournament = () => store().tournaments.find((item) => item.id === id)!;
    const [a, b, c] = tournament().players;
    let message: string | undefined;

    act(() => {
      store().togglePlayer(id, c.id);
    });
    await act(async () => {
      message = await store().generateRound(id);
    });
    expect(message).toBe(errorText('minimumPlayers'));

    act(() => {
      store().togglePlayer(id, c.id);
    });
    await act(async () => {
      message = await store().generateRound(id);
    });
    expect(message).toBeUndefined();

    act(() => {
      message = store().removePlayer(id, a.id);
    });
    expect(message).toBe(errorText('playerPlayed'));
    expect(tournament().players.map((player) => player.id)).toEqual([a.id, b.id, c.id]);

    // Renombrar respeta los nombres únicos.
    act(() => {
      message = store().renamePlayer(id, b.id, ' a ');
    });
    expect(message).toBe(errorText('nameTaken'));
    act(() => {
      message = store().renamePlayer(id, b.id, 'Beatriz');
    });
    expect(message).toBeUndefined();
    expect(tournament().players[1].name).toBe('Beatriz');
  });

  it('mesas libres: arma, guarda y vuelve a armar sin esperar a las demás', async () => {
    const store = setup();
    let id = '';
    let message: string | undefined;
    await act(async () => {
      id = (
        await store().createTournament({
          name: 'Tarde casual',
          format: 'Commander',
          freeTables: true,
          plannedRounds: 1,
          isPublic: true,
          players: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
        })
      ).id;
    });
    const tournament = () => store().tournaments.find((item) => item.id === id)!;
    const arm = async (names: string) => {
      const players = tournament().players.filter((player) => names.includes(player.name));
      await act(async () => {
        message = await store().armTable(
          id,
          players.map((player) => player.id),
        );
      });
      return tournament().rounds.at(-1)!;
    };
    const save = (round: Round) =>
      act(() => {
        const [pod] = round.pods;
        store().savePod(id, round.id, pod.id, { ...pod, results: results(pod.playerIds) });
      });

    const first = await arm('ABC');
    const second = await arm('DEF');
    expect(message).toBeUndefined();
    expect(first).toMatchObject({ status: 'activa', pods: [{ number: 1 }] });
    expect(second).toMatchObject({ status: 'activa', pods: [{ number: 2 }] });
    // Quien ya juega no se puede sentar en otra.
    await arm('AG');
    expect(message).toBe(i18n.t('app.freeTables.errors.size'));
    await arm('ABG');
    expect(message).toBe(i18n.t('app.freeTables.errors.busy'));
    expect(tournament().rounds).toHaveLength(2);

    // Guardar termina la mesa: se desocupa la 1 mientras la 2 sigue.
    save(first);
    expect(tournament().rounds[0]).toMatchObject({ status: 'completada' });
    expect(tournament().rounds[0].endedAt).toBeDefined();
    expect(tournament().rounds[1].status).toBe('activa');
    const third = await arm('ABG');
    expect(message).toBeUndefined();
    expect(third).toMatchObject({ number: 3, pods: [{ number: 1 }] });

    // Corregir una terminada la deja terminada y a la misma hora.
    const { endedAt } = tournament().rounds[0];
    save(tournament().rounds[0]);
    expect(tournament().rounds[0]).toMatchObject({ status: 'completada', endedAt });

    // Cancelar una del medio no repite números.
    act(() => store().cancelTable(id, second.id));
    expect(tournament().rounds.map((round) => round.number)).toEqual([1, 3]);
    expect(await arm('DEF')).toMatchObject({ number: 4, pods: [{ number: 2 }] });

    // Nada lo da por terminado, y cerrado ya no se arman mesas.
    expect(sessionStorage.getItem('torneos-tcg.completed-tournament')).toBeNull();
    act(() => store().updateTournament(id, { status: 'finalizado' }));
    await arm('ABC');
    expect(message).toBe(i18n.t('app.freeTables.errors.finished'));
  });

  it('los avisos salen en el idioma de la interfaz', async () => {
    const store = setup();
    const id = store().tournaments[0].id;
    await act(async () => {
      await store().generateRound(id);
    });
    const round = store().tournaments[0].rounds[0];
    const previous = i18n.language;
    try {
      await act(async () => {
        await i18n.changeLanguage('en');
      });
      let message: string | undefined;
      act(() => {
        message = store().completeRound(id, round.id);
      });
      expect(message).toBe('Start the round first.');
    } finally {
      await act(async () => {
        await i18n.changeLanguage(previous);
      });
    }
  });
});
