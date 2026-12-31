import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerVenueRequest,
  loadSharedVenues,
  loadVenuePermissions,
  removeVenuePermission,
} from '@/data/venuePermissionRepository';
import {
  showcasePermissions,
  showcaseShared,
  showcaseVenues,
} from '@/features/showcase/fixtures/events';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import { VenuesPage } from '@/features/venues/VenuesPage';
import i18n from '@/i18n';

vi.mock('@/state/TournamentContext', () => ({
  useTournaments: () => ({ tournaments: [], refreshTournaments: vi.fn() }),
}));
vi.mock('@/data/venuePermissionRepository', () => ({
  answerVenueRequest: vi.fn(async () => true),
  countVenueRequests: vi.fn(async () => 0),
  findSimilarVenues: vi.fn(async () => []),
  loadSharedVenues: vi.fn(),
  loadVenuePermissions: vi.fn(),
  removeVenuePermission: vi.fn(async () => undefined),
}));

const button = (name: string) => screen.getByRole('button', { name });
function setup() {
  const reload = vi.fn();
  render(
    <MemoryRouter>
      <ShowcaseAuthProvider>
        <VenuesPage
          venues={[showcaseVenues[0], showcaseShared[0]]}
          canPublish
          update={vi.fn()}
          remove={vi.fn()}
          reload={reload}
        />
      </ShowcaseAuthProvider>
    </MemoryRouter>,
  );
  return reload;
}

describe('Compartir en Mis sedes', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadVenuePermissions).mockResolvedValue(showcasePermissions);
    vi.mocked(loadSharedVenues).mockResolvedValue(showcaseShared);
  });

  it('acepta una solicitud y la quita de la lista', async () => {
    const reload = setup();
    expect(await screen.findByText('Bruno quiere usar La Mesa de Cartas')).toBeInTheDocument();
    vi.mocked(loadVenuePermissions).mockResolvedValue([]);
    fireEvent.click(button('Aceptar'));
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(answerVenueRequest).toHaveBeenCalledWith('permiso-bruno', true);
    expect(screen.queryByText('Bruno quiere usar La Mesa de Cartas')).toBeNull();
  });

  it('muestra quién puede usarla y pregunta antes de quitarle el permiso', async () => {
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Quién puede usarla · 2' }));
    fireEvent.click(button('Quitar el permiso a Carla'));
    expect(removeVenuePermission).not.toHaveBeenCalled();
    fireEvent.click(button('Quitar permiso'));
    await waitFor(() => expect(removeVenuePermission).toHaveBeenCalledWith('permiso-carla'));
  });

  it('las ajenas van aparte: se dejan de usar con confirmación, y una solicitud se cancela', async () => {
    setup();
    await screen.findByText('De otros organizadores');
    expect(screen.getAllByText('La Torre')).toHaveLength(1);
    fireEvent.click(button('Dejar de usarla'));
    fireEvent.click(button('Cancelar'));
    expect(removeVenuePermission).not.toHaveBeenCalled();
    fireEvent.click(button('Cancelar solicitud'));
    await waitFor(() => expect(removeVenuePermission).toHaveBeenCalledWith('permiso-cafe'));
  });

  it('sin la migración no ofrece compartir', async () => {
    vi.mocked(loadVenuePermissions).mockResolvedValue(undefined);
    vi.mocked(loadSharedVenues).mockResolvedValue([]);
    setup();
    await waitFor(() => expect(loadVenuePermissions).toHaveBeenCalled());
    expect(screen.queryByText(/Quién puede usarla/)).toBeNull();
  });
});
