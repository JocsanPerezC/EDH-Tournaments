import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { showToast } from '@/components/ui/toast';
import { findSimilarVenues, requestVenuePermission } from '@/data/venuePermissionRepository';
import { saveVenue } from '@/data/venueRepository';
import { showcaseSimilar } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';

vi.mock('@/components/ui/toast', () => ({ showToast: vi.fn() }));
vi.mock('@/data/venueRepository', () => ({
  listVenueAreas: async () => [],
  saveVenue: vi.fn(async (draft) => ({ ...draft, id: 'nueva' })),
  setVenueImage: vi.fn(),
}));
vi.mock('@/data/venuePermissionRepository', () => ({
  findSimilarVenues: vi.fn(),
  requestVenuePermission: vi.fn(),
}));

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
function setup() {
  const [onSaved, onRequested, onClose] = [vi.fn(), vi.fn(), vi.fn()];
  render(<VenueDialog canPublish onClose={onClose} onSaved={onSaved} onRequested={onRequested} />);
  type('Nombre de la sede', 'El dado azul');
  type('Ciudad o cantón', 'Montes de Oca');
  return { onSaved, onRequested, onClose, save: () => fireEvent.click(button('Guardar sede')) };
}
const button = (name: string) => screen.getByRole('button', { name });
const question = () => screen.findByRole('region', { name: '¿Es esta sede?' });

describe('Agregar una sede que ya existe', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findSimilarVenues).mockResolvedValue(showcaseSimilar);
  });

  it('pregunta antes de guardar y, si es otro lugar, la crea igual', async () => {
    const { onSaved, save } = setup();
    save();
    await waitFor(async () => expect(await question()).toHaveFocus());
    expect(saveVenue).not.toHaveBeenCalled();
    fireEvent.click(button('No, es otro lugar'));
    expect(screen.queryByText('¿Es esta sede?')).toBeNull();
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it('pide permiso con un mensaje; al volver, sigue lo que se había escrito', async () => {
    vi.mocked(requestVenuePermission).mockResolvedValue('sent');
    const { onRequested, onClose } = setup();
    await question();
    fireEvent.click(button('Pedir permiso para usar El Dado Azul'));
    fireEvent.click(button('Volver'));
    expect(screen.getByLabelText('Nombre de la sede')).toHaveValue('El dado azul');
    fireEvent.click(button('Pedir permiso para usar El Dado Azul'));
    expect(screen.getByRole('dialog', { name: 'Pedir permiso' })).toBeInTheDocument();
    type('Mensaje para Ana (opcional)', ' Hola ');
    fireEvent.click(button('Enviar solicitud'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requestVenuePermission).toHaveBeenCalledWith('sede-dado', 'Hola');
    expect(onRequested).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Ana'));
  });

  it('si no se puede enviar, dice por qué y no se cierra', async () => {
    vi.mocked(requestVenuePermission).mockResolvedValue('rejected');
    const { onClose } = setup();
    await question();
    fireEvent.click(button('Pedir permiso para usar El Dado Azul'));
    fireEvent.click(button('Enviar solicitud'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ana no aceptó tu solicitud.');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('si la búsqueda falla, la sede se guarda igual', async () => {
    vi.mocked(findSimilarVenues).mockRejectedValue(new Error('red'));
    const { onSaved, save } = setup();
    await act(async () => save());
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });
});
