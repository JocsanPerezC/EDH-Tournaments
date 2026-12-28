import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tournament } from '@/domain/types';
import { WinnersPhotoField } from '@/features/tournaments/components/WinnersPhotoField';
import i18n from '@/i18n';

const { setWinnersImage, showToast, winnersImageReady } = vi.hoisted(() => ({
  setWinnersImage: vi.fn(),
  showToast: vi.fn(),
  winnersImageReady: vi.fn(),
}));
vi.mock('@/state/TournamentContext', () => ({ useTournaments: () => ({ setWinnersImage }) }));
vi.mock('@/data/tournamentRepository', () => ({ winnersImageReady }));
vi.mock('@/components/ui/toast', () => ({ showToast }));
const photo = new Blob(['chica'], { type: 'image/jpeg' });
vi.mock('@/lib/resizeImage', () => ({ resizeImage: async () => photo }));

const tournament = { id: 't1', name: 'Viernes', status: 'finalizado' } as Tournament;
const choose = (label: string, type = 'image/png') =>
  fireEvent.change(screen.getByLabelText(label), {
    target: { files: [new File(['foto'], 'foto', { type })] },
  });

describe('Foto de los ganadores', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    showToast.mockReset();
    setWinnersImage.mockReset().mockResolvedValue(undefined);
    winnersImageReady.mockReset().mockResolvedValue(true);
  });

  it('se guarda al elegirla', async () => {
    render(<WinnersPhotoField tournament={tournament} />);
    await screen.findByText('Agregar foto de los ganadores');
    choose('Agregar foto de los ganadores');
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Foto guardada.'));
    expect(setWinnersImage).toHaveBeenCalledWith('t1', photo);
  });

  it('se muestra y se puede cambiar o quitar', async () => {
    render(<WinnersPhotoField tournament={{ ...tournament, winnersImageUrl: '/foto.jpg' }} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', '/foto.jpg');
    expect(screen.getByLabelText('Cambiar')).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Foto quitada.'));
    expect(setWinnersImage).toHaveBeenCalledWith('t1', null);
  });

  it('avisa si el archivo no sirve o no se pudo guardar', async () => {
    setWinnersImage.mockRejectedValue(new Error('red'));
    render(<WinnersPhotoField tournament={tournament} />);
    await screen.findByText('Agregar foto de los ganadores');
    choose('Agregar foto de los ganadores', 'application/pdf');
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining('No pudimos usar ese archivo'),
      true,
    );
    expect(setWinnersImage).not.toHaveBeenCalled();
    choose('Agregar foto de los ganadores');
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(expect.stringContaining('guardar la foto'), true),
    );
  });

  it('no aparece con el torneo en juego, aunque tenga foto', () => {
    const { container } = render(
      <WinnersPhotoField
        tournament={{ ...tournament, status: 'activo', winnersImageUrl: '/foto.jpg' }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(winnersImageReady).not.toHaveBeenCalled();
  });

  it('no aparece si la base aún no tiene la columna', async () => {
    winnersImageReady.mockResolvedValue(false);
    const { container } = render(<WinnersPhotoField tournament={tournament} />);
    await waitFor(() => expect(winnersImageReady).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
