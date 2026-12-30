import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Round, Standing, Tournament } from '@/domain/types';
import { StandingsActions } from '@/features/tournaments/components/StandingsActions';
import i18n from '@/i18n';

const { openAppTab, setWinnersImage, showToast, winnersImageReady } = vi.hoisted(() => ({
  openAppTab: vi.fn(),
  setWinnersImage: vi.fn(),
  showToast: vi.fn(),
  winnersImageReady: vi.fn(),
}));
vi.mock('@/state/TournamentContext', () => ({ useTournaments: () => ({ setWinnersImage }) }));
vi.mock('@/data/tournamentRepository', () => ({ winnersImageReady }));
vi.mock('@/lib/appTab', () => ({ openAppTab }));
vi.mock('@/components/ui/toast', () => ({ showToast }));
const photo = new Blob(['chica'], { type: 'image/jpeg' });
vi.mock('@/lib/resizeImage', () => ({ resizeImage: async () => photo }));

const tournament = {
  id: 't1',
  name: 'Viernes',
  status: 'finalizado',
  plannedRounds: 2,
  rounds: [],
} as unknown as Tournament;
const rows = [{}] as Standing[];
const playing = (...statuses: Round['status'][]) => ({
  ...tournament,
  status: 'activo' as const,
  winnersImageUrl: '/foto.jpg',
  rounds: statuses.map((status) => ({ status }) as Round),
});
const choose = (type = 'image/png') =>
  fireEvent.change(screen.getByLabelText('Foto de los ganadores'), {
    target: { files: [new File(['foto'], 'foto', { type })] },
  });
/** Sin nada más que ofrecer, el menú solo explica cómo se ordena. */
const expectOnlyHelp = () => {
  openMenu();
  expect(
    [...screen.getByRole('group').querySelectorAll('button')].map((item) => item.textContent),
  ).toEqual(['Cómo se calcula la clasificación']);
  openMenu();
};
const openMenu = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Opciones de Clasificación' }));

describe('Acciones de Clasificación', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    showToast.mockReset();
    setWinnersImage.mockReset().mockResolvedValue(undefined);
    winnersImageReady.mockReset().mockResolvedValue(true);
  });

  it('guarda la foto de los ganadores al elegirla', async () => {
    render(<StandingsActions tournament={tournament} rows={rows} />);
    await screen.findByLabelText('Foto de los ganadores');
    choose();
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Foto guardada.'));
    openMenu();
    expect(screen.getByRole('button', { name: /Agregar foto de los ganadores/ })).toBeEnabled();
    expect(setWinnersImage).toHaveBeenCalledWith('t1', photo);
  });

  it('con foto, se cambia o se quita desde el menú', async () => {
    render(
      <StandingsActions tournament={{ ...tournament, winnersImageUrl: '/foto.jpg' }} rows={rows} />,
    );
    openMenu();
    expect(screen.queryByRole('button', { name: /Agregar foto/ })).toBeNull();
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    fireEvent.click(screen.getByRole('button', { name: /Cambiar foto/ }));
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar foto' }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Foto quitada.'));
    expect(setWinnersImage).toHaveBeenCalledWith('t1', null);
  });

  it('avisa si el archivo no sirve o no se pudo guardar', async () => {
    setWinnersImage.mockRejectedValue(new Error('red'));
    render(<StandingsActions tournament={tournament} rows={rows} />);
    await screen.findByLabelText('Foto de los ganadores');
    choose('application/pdf');
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining('No pudimos usar ese archivo'),
      true,
    );
    expect(setWinnersImage).not.toHaveBeenCalled();
    choose();
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(expect.stringContaining('guardar la foto'), true),
    );
  });

  it('ofrece la foto al terminar todas las rondas, sin esperar a finalizar el torneo', () => {
    render(<StandingsActions tournament={playing('completada', 'completada')} rows={rows} />);
    openMenu();
    expect(screen.getByRole('button', { name: /Cambiar foto/ })).toBeEnabled();
  });

  it('no ofrece la foto mientras falten rondas, aunque tenga una', () => {
    const { rerender } = render(<StandingsActions tournament={playing()} rows={rows} />);
    expectOnlyHelp();
    rerender(<StandingsActions tournament={playing('completada')} rows={rows} />);
    expectOnlyHelp();
    rerender(<StandingsActions tournament={playing('completada', 'activa')} rows={rows} />);
    expectOnlyHelp();
    expect(winnersImageReady).not.toHaveBeenCalled();
  });

  it('no ofrece la foto si la base aún no tiene la columna', async () => {
    winnersImageReady.mockResolvedValue(false);
    render(<StandingsActions tournament={tournament} rows={rows} />);
    await waitFor(() => expect(winnersImageReady).toHaveBeenCalled());
    expectOnlyHelp();
  });

  it('abre la vista pública en otra pestaña solo si el torneo es público', () => {
    const shared = { ...tournament, isPublic: true, publicSlug: 'x1', rounds: [] };
    const { rerender } = render(<StandingsActions tournament={shared} rows={rows} />);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir la vista pública' }));
    expect(openAppTab).toHaveBeenCalledWith('/t/x1?view=standings');
    rerender(<StandingsActions tournament={{ ...shared, isPublic: false }} rows={rows} />);
    expectOnlyHelp();
  });

  it('comparte la clasificación desde que hay resultados', () => {
    const { rerender } = render(<StandingsActions tournament={playing('activa')} rows={rows} />);
    expectOnlyHelp();
    const played = [{ roundsPlayed: 1 }] as Standing[];
    rerender(<StandingsActions tournament={playing('activa')} rows={played} />);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Compartir la clasificación' }));
    expect(screen.getByRole('dialog')).toBeVisible();
  });

  it('explica cómo se ordena la clasificación', () => {
    render(<StandingsActions tournament={playing('activa')} rows={rows} />);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Cómo se calcula la clasificación' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Puntos: la suma');
  });
});
