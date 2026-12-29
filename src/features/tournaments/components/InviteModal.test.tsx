import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTournamentInvitation,
  openTournamentInvitation,
  revokeTournamentJoinLink,
} from '@/data/playerRepository';
import { InviteModal } from '@/features/tournaments/components/InviteModal';
import i18n from '@/i18n';

vi.mock('@/data/playerRepository', () => ({
  createTournamentInvitation: vi.fn(),
  openTournamentInvitation: vi.fn(),
  revokeTournamentJoinLink: vi.fn(),
}));

const onClose = vi.fn();
const open = (status: 'activo' | 'finalizado' = 'activo') =>
  render(<InviteModal tournament={{ id: 't1', name: 'Liga', status }} onClose={onClose} />);
const menu = async (action: string) => {
  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Código de invitación' }));
  fireEvent.click(screen.getByRole('button', { name: action }));
};

describe('Invitar jugadores', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(openTournamentInvitation).mockResolvedValue({ token: 'abc', code: 'K7Q2M9' });
  });

  it('muestra el código, el QR y cómo compartirlo, sin pasos previos', async () => {
    open();
    expect(await screen.findByText('K7Q2M9')).toBeVisible();
    expect(openTournamentInvitation).toHaveBeenCalledWith('t1', true);
    expect(await screen.findByRole('img', { name: /Código QR/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Compartir' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copiar código' })).toBeVisible();
  });

  it('en un torneo finalizado no crea un código sin que se pida', async () => {
    vi.mocked(openTournamentInvitation).mockResolvedValue(undefined);
    open('finalizado');
    expect(await screen.findByRole('button', { name: 'Crear código' })).toBeVisible();
    expect(openTournamentInvitation).toHaveBeenCalledWith('t1', false);
  });

  it('genera otro código desde el menú', async () => {
    vi.mocked(createTournamentInvitation).mockResolvedValue({ token: 'def', code: 'ZZZ999' });
    open();
    await menu('Generar otro código');
    expect(await screen.findByText('ZZZ999')).toBeVisible();
    expect(screen.queryByText('K7Q2M9')).toBeNull();
  });

  it('revoca solo tras confirmar, y no crea otro por su cuenta', async () => {
    open();
    await menu('Revocar código');
    expect(revokeTournamentJoinLink).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('K7Q2M9')).toBeVisible();
    await menu('Revocar código');
    fireEvent.click(screen.getByRole('button', { name: 'Revocar código' }));
    expect(await screen.findByRole('button', { name: 'Crear código' })).toBeVisible();
    expect(revokeTournamentJoinLink).toHaveBeenCalledWith('t1');
    expect(createTournamentInvitation).not.toHaveBeenCalled();
  });

  it('Escape cierra primero el menú y luego la ventana', async () => {
    open();
    const options = await screen.findByRole('button', { name: /Opciones de/ });
    fireEvent.click(options);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(options).toHaveAttribute('aria-expanded', 'false');
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(options, { key: 'Escape' });
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('en grande muestra solo el código y el QR, y al cerrar vuelve la entrada', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver en pantalla grande' }));
    expect(screen.getByRole('dialog', { name: 'Liga' })).toHaveClass('is-big');
    expect(screen.getByText('K7Q2M9')).toBeVisible();
    expect(await screen.findByRole('img', { name: /Código QR/ })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Compartir' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.getByRole('button', { name: 'Compartir' })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('si no carga, deja intentarlo otra vez', async () => {
    vi.mocked(openTournamentInvitation).mockRejectedValueOnce(new Error('red'));
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar la invitación');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('K7Q2M9')).toBeVisible();
  });
});
