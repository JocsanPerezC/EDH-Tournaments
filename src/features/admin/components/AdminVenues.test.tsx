import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { saveVenue } from '@/data/venueRepository';
import { AdminVenues } from '@/features/admin/components/AdminVenues';
import { showcaseAdminOverview } from '@/features/showcase/fixtures/admin';
import i18n from '@/i18n';

vi.mock('@/data/adminRepository', () => ({ setVenueHidden: vi.fn() }));
vi.mock('@/data/venueRepository', () => ({
  saveVenue: vi.fn(async (draft, id) => ({ ...draft, id })),
  listVenueAreas: vi.fn(async () => []),
}));

const venue = showcaseAdminOverview.venues!.find((item) => !item.isPublic && !item.hidden)!;

function setup(isSuperAdmin: boolean) {
  const onChanged = vi.fn().mockResolvedValue(undefined);
  render(
    <MemoryRouter>
      <AdminVenues
        venues={[venue]}
        profilesById={new Map()}
        isSuperAdmin={isSuperAdmin}
        search=""
        filter=""
        sortValue=""
        page={1}
        onChange={vi.fn()}
        onOpenOrganizer={vi.fn()}
        onChanged={onChanged}
      />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: venue.name }));
  return onChanged;
}

describe('AdminVenues', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(() => vi.clearAllMocks());

  it('muestra y corrige una sede privada sin tocar su visibilidad', async () => {
    const onChanged = setup(true);
    const detail = within(screen.getByRole('dialog'));
    expect(detail.getByText(venue.address)).toBeVisible();
    fireEvent.click(detail.getByRole('button', { name: 'Editar sede' }));
    fireEvent.change(screen.getByLabelText('Nombre de la sede'), { target: { value: 'Nueva' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar sede' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    const [draft, id] = vi.mocked(saveVenue).mock.calls[0];
    expect(id).toBe(venue.id);
    expect(draft.name).toBe('Nueva');
    expect(draft).not.toHaveProperty('isPublic');
  });

  it('a un administrador no le muestra la dirección ni le deja editar', () => {
    setup(false);
    expect(screen.queryByText(venue.address)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar sede' })).toBeNull();
  });
});
