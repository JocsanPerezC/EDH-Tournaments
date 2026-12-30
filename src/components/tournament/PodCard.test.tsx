import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TournamentContext } from '@/state/TournamentContext';
import type { TournamentStore } from '@/state/tournamentStore';
import { PodCard } from '@/components/tournament/PodCard';
import i18n from '@/i18n';

const pod = {
  id: 'pod',
  number: 1,
  playerIds: ['a', 'b', 'c'],
  results: [
    { playerId: 'a', points: 3, kills: 2, firstBlood: true, outcome: 'win' as const },
    { playerId: 'b', points: 1, kills: 0, firstBlood: false, outcome: 'loss' as const },
    { playerId: 'c', points: 0, kills: 0, firstBlood: false, outcome: 'loss' as const },
  ],
};

function renderPod(tracksKills: boolean, tracksFirstBlood: boolean) {
  return render(
    <TournamentContext.Provider value={{ savePod: vi.fn() } as unknown as TournamentStore}>
      <PodCard
        tournamentId="tournament"
        roundId="round"
        pod={pod}
        names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
        readOnly
        editable={false}
        tracksKills={tracksKills}
        tracksFirstBlood={tracksFirstBlood}
      />
    </TournamentContext.Provider>,
  );
}

describe('PodCard', () => {
  it('oculta kills y primera sangre cuando el torneo no las registra', () => {
    renderPod(false, false);

    expect(screen.queryByText(i18n.t('app.common.kills'))).not.toBeInTheDocument();
    expect(screen.queryByText(i18n.t('app.common.firstBlood'))).not.toBeInTheDocument();
  });

  it('muestra primera sangre junto a los datos del jugador cuando está activa', () => {
    renderPod(true, true);

    expect(screen.getAllByText(i18n.t('app.common.kills'))).toHaveLength(3);
    // Solo quien la hizo lleva la marca de primera sangre.
    expect(screen.getAllByLabelText(i18n.t('app.common.firstBlood'))).toHaveLength(1);
  });

  it('muestra cómo ganó el ganador en la mesa guardada', () => {
    render(
      <TournamentContext.Provider value={{ savePod: vi.fn() } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{
            ...pod,
            results: pod.results.map((result) =>
              result.outcome === 'win' ? { ...result, winMethod: 'combo' as const } : result,
            ),
          }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly
          editable={false}
          winMethods={['combat', 'combo']}
        />
      </TournamentContext.Provider>,
    );

    expect(screen.getByText(i18n.t('app.winMethods.combo'))).toBeInTheDocument();
  });

  it('dice cuánto duró la mesa guardada aunque la ronda siga activa', () => {
    render(
      <PodCard
        tournamentId="tournament"
        roundId="round"
        pod={{ ...pod, finishedAt: '2026-10-24T18:01:27.000Z' }}
        names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
        readOnly={false}
        editable
        roundStartedAt="2026-10-24T18:00:00.000Z"
      />,
    );

    expect(
      screen.getByText(i18n.t('app.tournament.finishedIn', { time: '1:27' })),
    ).toBeInTheDocument();
  });

  it('pregunta cómo ganó y guarda la forma solo en el ganador', () => {
    const savePod = vi.fn(() => undefined);
    render(
      <TournamentContext.Provider value={{ savePod } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={pod}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
          winMethods={['combat', 'combo']}
        />
      </TournamentContext.Provider>,
    );

    // La mesa ya guardada aparece plegada: se abre con "Corregir".
    fireEvent.click(screen.getByRole('button', { name: i18n.t('app.tournament.editPod') }));
    expect(
      screen.getByText(i18n.t('app.winMethods.question', { name: 'Ana', count: 1 })),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(i18n.t('app.winMethods.combo')));
    fireEvent.submit(
      screen
        .getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) })
        .closest('form')!,
    );

    const saved = (savePod.mock.calls[0] as unknown[])[3] as {
      results: { playerId: string; winMethod?: string }[];
    };
    expect(saved.results.find((result) => result.playerId === 'a')?.winMethod).toBe('combo');
    expect(saved.results.find((result) => result.playerId === 'b')?.winMethod).toBeUndefined();
  });

  it('no pregunta cómo ganó si el torneo no lo registra', () => {
    render(
      <TournamentContext.Provider value={{ savePod: vi.fn() } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={pod}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
        />
      </TournamentContext.Provider>,
    );

    expect(
      screen.queryByText(i18n.t('app.winMethods.question', { name: 'Ana', count: 1 })),
    ).not.toBeInTheDocument();
  });

  it('"¿Quién ganó?" marca al resto con derrota; los puntos se escriben a mano', () => {
    const savePod = vi.fn(() => undefined);
    render(
      <TournamentContext.Provider value={{ savePod } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
        />
      </TournamentContext.Provider>,
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Bruno' }));
    // Los puntos arrancan en 0, como las kills.
    expect(
      screen.getByLabelText(i18n.t('app.tournament.pointsFor', { player: 'Ana' })),
    ).toHaveValue(0);
    fireEvent.change(
      screen.getByLabelText(i18n.t('app.tournament.pointsFor', { player: 'Bruno' })),
      { target: { value: '3' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
    );

    const saved = (savePod.mock.calls[0] as unknown[])[3] as {
      results: { playerId: string; outcome?: string; points: number }[];
    };
    expect(saved.results.map((result) => [result.playerId, result.outcome, result.points])).toEqual(
      [
        ['a', 'loss', 0],
        ['b', 'win', 3],
        ['c', 'loss', 0],
      ],
    );
  });

  it('tocar la carta de alguien lo marca como ganador, y tocarla otra vez lo quita', () => {
    const { container } = render(
      <TournamentContext.Provider value={{ savePod: vi.fn() } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
        />
      </TournamentContext.Provider>,
    );
    const card = container.querySelectorAll('.table-board__card')[1];

    fireEvent.click(card);
    expect(screen.getByRole('radio', { name: 'Bruno' })).toBeChecked();
    fireEvent.click(card);
    expect(screen.getByRole('radio', { name: 'Bruno' })).not.toBeChecked();
  });

  it('dice junto a cada campo qué falta y no guarda', () => {
    const savePod = vi.fn(() => undefined);
    render(
      <TournamentContext.Provider value={{ savePod } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
        />
      </TournamentContext.Provider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
    );

    expect(savePod).not.toHaveBeenCalled();
    // Un solo aviso para la mesa: falta decir quién ganó.
    expect(
      screen.getByText(i18n.t('app.tournament.entryErrors.winnerRequired')),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Bruno' })).toHaveAttribute('aria-invalid', 'true');
    // Los puntos vacíos también se marcan junto al campo.
    fireEvent.change(screen.getByLabelText(i18n.t('app.tournament.pointsFor', { player: 'Ana' })), {
      target: { value: '' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
    );
    expect(
      screen.getByLabelText(i18n.t('app.tournament.pointsFor', { player: 'Ana' })),
    ).toHaveAttribute('aria-invalid', 'true');
  });

  it('"Resultado por jugador" permite lo que un solo ganador no describe', () => {
    const savePod = vi.fn(() => undefined);
    render(
      <TournamentContext.Provider value={{ savePod } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
        />
      </TournamentContext.Provider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.tableOptions', { number: 1 }) }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.outcomePerPlayer') }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
    );
    expect(screen.getAllByText(i18n.t('app.tournament.entryErrors.outcomeRequired'))).toHaveLength(
      3,
    );
    const wins = screen.getAllByRole('radio', { name: i18n.t('app.common.win') });
    fireEvent.click(wins[0]);
    fireEvent.click(wins[1]);
    fireEvent.click(screen.getAllByRole('radio', { name: i18n.t('app.common.loss') })[2]);
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
    );

    const saved = (savePod.mock.calls[0] as unknown[])[3] as { results: { outcome?: string }[] };
    expect(saved.results.map((result) => result.outcome)).toEqual(['win', 'win', 'loss']);
  });

  it('tocar otra vez el ganador, el empate o la primera sangre lo quita', () => {
    render(
      <TournamentContext.Provider value={{ savePod: vi.fn() } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
          readOnly={false}
          editable
          tracksFirstBlood
        />
      </TournamentContext.Provider>,
    );
    for (const name of [
      i18n.t('app.tournament.quickDraw'),
      'Ana',
      i18n.t('app.tournament.firstBloodFor', { player: 'Ana' }),
    ]) {
      fireEvent.click(screen.getByRole('radio', { name }));
      expect(screen.getByRole('radio', { name })).toBeChecked();
      fireEvent.click(screen.getByRole('radio', { name }));
      expect(screen.getByRole('radio', { name })).not.toBeChecked();
    }
    // Sin nada elegido, guardar vuelve a pedir quién ganó.
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
    );
    expect(
      screen.getByText(i18n.t('app.tournament.entryErrors.winnerRequired')),
    ).toBeInTheDocument();
  });

  it('en Dual Commander se tocan dos ganadores y los otros dos quedan con derrota', () => {
    const savePod = vi.fn(() => undefined);
    render(
      <TournamentContext.Provider value={{ savePod } as unknown as TournamentStore}>
        <PodCard
          tournamentId="tournament"
          roundId="round"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c', 'd'] }}
          names={{ a: 'Ana', b: 'Bruno', c: 'Carla', d: 'Diego' }}
          readOnly={false}
          editable
          winMethods={['combat', 'combo']}
          format="Dual Commander"
        />
      </TournamentContext.Provider>,
    );
    const save = () =>
      fireEvent.click(
        screen.getByRole('button', { name: i18n.t('app.tournament.saveTable', { number: 1 }) }),
      );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ana' }));
    expect(
      screen.getByText(i18n.t('app.tournament.winnersPending', { count: 1 })),
    ).toBeInTheDocument();
    save();
    expect(savePod).not.toHaveBeenCalled();
    expect(
      screen.getByText(i18n.t('app.tournament.entryErrors.winnersRequired')),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Carla' }));
    fireEvent.click(screen.getByLabelText(i18n.t('app.winMethods.combo')));
    save();
    const saved = (savePod.mock.calls[0] as unknown[])[3] as {
      results: { outcome?: string; winMethod?: string }[];
    };
    expect(saved.results.map((result) => [result.outcome, result.winMethod])).toEqual([
      ['win', 'combo'],
      ['loss', undefined],
      ['win', 'combo'],
      ['loss', undefined],
    ]);
  });

  it('− y + cambian los puntos sin escribir, y las kills no pasan de los rivales', () => {
    render(
      <PodCard
        tournamentId="tournament"
        roundId="round"
        pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
        names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
        readOnly={false}
        editable
        onSave={() => undefined}
      />,
    );
    const button = (key: string) =>
      screen.getByRole('button', { name: i18n.t(`app.tournament.${key}`, { player: 'Ana' }) });

    expect(button('pointsLess')).toBeDisabled();
    fireEvent.click(button('pointsMore'));
    fireEvent.click(button('pointsMore'));
    fireEvent.click(button('pointsLess'));
    expect(
      screen.getByLabelText(i18n.t('app.tournament.pointsFor', { player: 'Ana' })),
    ).toHaveValue(1);
    fireEvent.click(button('killsMore'));
    fireEvent.click(button('killsMore'));
    expect(button('killsMore')).toBeDisabled();
  });

  it('pone los puntos de la última mesa al elegir quién ganó, sin pisar lo escrito', () => {
    render(
      <PodCard
        tournamentId="tournament"
        roundId="round"
        pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] }}
        names={{ a: 'Ana', b: 'Bruno', c: 'Carla' }}
        readOnly={false}
        editable
        suggestedPoints={{ win: 5, loss: 1 }}
        onSave={() => undefined}
      />,
    );
    const points = () =>
      ['Ana', 'Bruno', 'Carla'].map(
        (player) =>
          screen.getByLabelText<HTMLInputElement>(i18n.t('app.tournament.pointsFor', { player }))
            .value,
      );

    fireEvent.change(
      screen.getByLabelText(i18n.t('app.tournament.pointsFor', { player: 'Carla' })),
      { target: { value: '2' } },
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Ana' }));
    expect(points()).toEqual(['5', '1', '2']);
    expect(screen.getByText(i18n.t('app.tournament.pointsCopied'))).toBeInTheDocument();
    // Corregir quién ganó mueve los puntos; quitarlo los deja en 0.
    fireEvent.click(screen.getByRole('radio', { name: 'Bruno' }));
    expect(points()).toEqual(['1', '5', '2']);
    fireEvent.click(screen.getByRole('radio', { name: 'Bruno' }));
    expect(points()).toEqual(['0', '0', '2']);
  });
});
