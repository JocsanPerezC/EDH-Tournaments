import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tournament } from '@/domain/types';
import { TournamentImageSettings } from '@/features/tournaments/components/TournamentImageSettings';
import i18n from '@/i18n';

const { setTournamentImage, showToast } = vi.hoisted(() => ({
  setTournamentImage: vi.fn(),
  showToast: vi.fn(),
}));
vi.mock('@/state/TournamentContext', () => ({ useTournaments: () => ({ setTournamentImage }) }));
vi.mock('@/components/ui/toast', () => ({ showToast }));
const photo = new Blob(['chica'], { type: 'image/jpeg' });
vi.mock('@/lib/resizeImage', () => ({ resizeImage: async () => photo }));

const tournament = { id: 't1', status: 'finalizado', imageUrl: '/foto.jpg' } as Tournament;
const choose = () =>
  fireEvent.change(screen.getByLabelText('Cambiar imagen'), {
    target: { files: [new File(['foto'], 'foto.png', { type: 'image/png' })] },
  });

describe('Foto del torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    showToast.mockReset();
    setTournamentImage.mockReset().mockResolvedValue(undefined);
  });

  it('se guarda al elegirla, aunque el torneo ya haya terminado', async () => {
    render(<TournamentImageSettings tournament={tournament} />);
    choose();
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Foto guardada.'));
    expect(setTournamentImage).toHaveBeenCalledWith('t1', photo);
  });

  it('se puede quitar', async () => {
    render(<TournamentImageSettings tournament={tournament} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar imagen' }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Foto quitada.'));
    expect(setTournamentImage).toHaveBeenCalledWith('t1', null);
  });

  it('avisa si no se pudo guardar', async () => {
    setTournamentImage.mockRejectedValue(new Error('red'));
    render(<TournamentImageSettings tournament={tournament} />);
    choose();
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(expect.stringContaining('No pudimos'), true),
    );
  });
});
