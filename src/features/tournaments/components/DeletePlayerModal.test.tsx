import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DeletePlayerModal } from '@/features/tournaments/components/DeletePlayerModal';
import i18n from '@/i18n';

const open = (inRound: boolean, active = true) => {
  const actions = { onClose: vi.fn(), onDelete: vi.fn(), onRetire: vi.fn() };
  render(
    <DeletePlayerModal
      player={{ id: 'a', name: 'Ana', active, tieBreaker: 1 }}
      inRound={inRound}
      {...actions}
    />,
  );
  return actions;
};
const button = (name: string) => screen.queryByRole('button', { name });

describe('Eliminar jugador', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('elimina a quien todavía no está en una ronda', () => {
    const { onDelete } = open(false);
    fireEvent.click(button('Eliminar')!);
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('a quien ya está en una ronda ofrece retirarlo en vez de eliminarlo', () => {
    const { onDelete, onRetire } = open(true);
    expect(screen.getByRole('heading', { name: 'No se puede eliminar a Ana' })).toBeVisible();
    expect(button('Eliminar')).toBeNull();
    fireEvent.click(button('Retirar')!);
    expect(onRetire).toHaveBeenCalledOnce();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('si ya se retiró, solo lo explica', () => {
    open(true, false);
    expect(screen.getByText(/ya se retiró/)).toBeVisible();
    expect(button('Eliminar')).toBeNull();
    expect(button('Retirar')).toBeNull();
  });
});
