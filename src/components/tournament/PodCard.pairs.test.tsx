import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PodCard } from '@/components/tournament/PodCard';
import i18n from '@/i18n';
import { TournamentContext } from '@/state/TournamentContext';
import type { TournamentStore } from '@/state/tournamentStore';

const names = { a: 'Ana', b: 'Beto', c: 'Carla', d: 'Dani' };

describe('Anotar una mesa de parejas fijas', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('un toque marca a la pareja y los puntos son de los dos', () => {
    const onSave = vi.fn();
    render(
      <TournamentContext.Provider value={{ savePod: vi.fn() } as unknown as TournamentStore}>
        <PodCard
          tournamentId="t"
          roundId="r"
          pod={{ id: 'pod', number: 1, playerIds: ['a', 'b', 'c', 'd'] }}
          names={names}
          readOnly={false}
          editable
          format="Dual Commander"
          sides={[
            ['a', 'b'],
            ['c', 'd'],
          ]}
          onSave={onSave}
        />
      </TournamentContext.Provider>,
    );
    // Las dos parejas y «Empate».
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getAllByRole('spinbutton', { name: /punto/i })).toHaveLength(2);

    // Sin ganador ni empate no se guarda.
    fireEvent.click(screen.getByRole('button', { name: /guardar/i }));
    expect(screen.getByText(i18n.t('app.pairs.winnerRequired'))).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    const winners = screen.getByRole('radio', { name: 'Ana y Beto' });
    fireEvent.click(winners);
    expect(winners).toBeChecked();
    fireEvent.change(screen.getAllByRole('spinbutton', { name: /punto/i })[0], {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByRole('button', { name: /guardar/i }));
    expect(onSave).toHaveBeenCalledOnce();
    const saved = JSON.stringify(onSave.mock.calls[0]);
    expect(saved.match(/"outcome":"win"/g)).toHaveLength(2);
    expect(saved.match(/"points":3/g)).toHaveLength(2);
  });
});
