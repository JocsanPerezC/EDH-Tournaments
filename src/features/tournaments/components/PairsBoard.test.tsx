import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Tournament } from '@/domain/types';
import { showcasePairsTournament } from '@/features/showcase/fixtures/tournaments';
import { PairsBoard } from '@/features/tournaments/components/PairsBoard';
import i18n from '@/i18n';

const arriving: Tournament = {
  ...showcasePairsTournament,
  rounds: [],
  players: showcasePairsTournament.players.map((player, index) =>
    index < 6 ? player : { ...player, pairId: undefined },
  ),
};

function show(tournament: Tournament) {
  const on = {
    onPair: vi.fn(),
    onRandom: vi.fn(),
    onSeparate: vi.fn(),
    onEdit: vi.fn(),
    onToggle: vi.fn(),
    onDelete: vi.fn(),
  };
  render(<PairsBoard tournament={tournament} matches={() => true} addedIds={[]} {...on} />);
  return on;
}

describe('Armar parejas', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('tocar a dos personas las junta; tocar dos veces a la misma la suelta', () => {
    const { onPair } = show(arriving);
    const person = (name: string) =>
      screen.getByText(name, { selector: '.pairs-board__alone span' }).closest('button')!;
    fireEvent.click(person('Andrés'));
    expect(person('Andrés')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('¿Con quién juega Andrés?');
    fireEvent.click(person('Andrés'));
    expect(person('Andrés')).toHaveAttribute('aria-pressed', 'false');
    expect(onPair).not.toHaveBeenCalled();

    fireEvent.click(person('Andrés'));
    fireEvent.click(person('Luis'));
    expect(onPair.mock.calls[0].map((player: { name: string }) => player.name)).toEqual([
      'Andrés',
      'Luis',
    ]);
  });

  it('una pareja que ya jugó no ofrece separarse, solo retirarse', () => {
    show(showcasePairsTournament);
    fireEvent.click(screen.getByRole('button', { name: /Jocsan y Valeska/ }));
    expect(screen.queryByText(i18n.t('app.pairs.separate'))).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('app.pairs.retire'))).toBeInTheDocument();
  });
});
