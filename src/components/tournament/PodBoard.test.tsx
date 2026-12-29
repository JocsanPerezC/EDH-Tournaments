import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PodBoard } from '@/components/tournament/PodBoard';
import type { Pod } from '@/domain/types';
import i18n from '@/i18n';
import { setTableCardsSetting } from '@/lib/appearance/tableCards';

const ids = ['a', 'b', 'c', 'd', 'e'];
const names = { a: 'Ana', b: 'Bruno', c: 'Carla', d: 'Diego', e: 'Elena' };
const podOf = (count: number, played = false): Pod => ({
  id: 'pod',
  number: 1,
  playerIds: ids.slice(0, count),
  results: played
    ? ids.slice(0, count).map((playerId, index) => ({
        playerId,
        points: index === 1 ? 5 : 1,
        kills: 0,
        outcome: index === 1 ? ('win' as const) : ('loss' as const),
      }))
    : undefined,
});
const board = (pod: Pod, alwaysCards?: boolean) => (
  <PodBoard
    pod={pod}
    names={names}
    tracksKills
    tracksFirstBlood={false}
    showWinMethod={false}
    alwaysCards={alwaysCards}
  />
);
const sides = () =>
  screen
    .getAllByRole('listitem')
    .map((seat) => ['top', 'end', 'bottom'].find((side) => seat.classList.contains(`is-${side}`)));

describe('PodBoard', () => {
  afterEach(() => act(() => setTableCardsSetting(true)));

  it('sienta a dos personas por lado y a la quinta en la punta', () => {
    const { rerender } = render(board(podOf(4)));
    expect(sides()).toEqual(['top', 'top', 'bottom', 'bottom']);
    rerender(board(podOf(5)));
    expect(sides()).toEqual(['top', 'top', 'end', 'bottom', 'bottom']);
    rerender(board(podOf(3)));
    expect(sides()).toEqual(['top', 'top', 'bottom']);
  });

  it('deja a cada quien en su asiento aunque gane', () => {
    render(board(podOf(4, true)));
    const seats = screen.getAllByRole('listitem');
    expect(within(seats[1]).getByText('Bruno')).toBeInTheDocument();
    expect(seats[1]).toHaveClass('is-win');
  });

  it('pasa a lista con los mismos datos cuando se apagan las cartas', () => {
    const { container } = render(board(podOf(4, true)));
    act(() => setTableCardsSetting(false));
    expect(container.querySelector('.table-board')).toBeNull();
    const row = screen.getByText('Bruno').closest('li')!;
    expect(within(row).getByText(i18n.t('app.common.win'))).toBeInTheDocument();
    expect(within(row).getByText('5')).toBeInTheDocument();
    expect(localStorage.getItem('torneos-tcg.table-cards')).toBe('0');
  });

  it('en la pantalla grande siempre muestra las cartas', () => {
    act(() => setTableCardsSetting(false));
    const { container } = render(board(podOf(4), true));
    expect(container.querySelector('.table-board')).not.toBeNull();
  });
});
