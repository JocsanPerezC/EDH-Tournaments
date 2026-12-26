import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { showToast } from '@/components/ui/toast';
import { saveVenue, setVenueImage } from '@/data/venueRepository';
import { showcaseVenues } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';

vi.mock('@/components/ui/toast', () => ({ showToast: vi.fn() }));
vi.mock('@/data/venueRepository', () => ({
  listVenueAreas: async () => [],
  saveVenue: vi.fn(async (draft, id) => ({ ...draft, id })),
  setVenueImage: vi.fn(),
}));

const initial = { ...showcaseVenues[0], imageUrl: '/foto.jpg' };
function setup() {
  const onSaved = vi.fn();
  render(<VenueDialog initial={initial} canPublish onClose={vi.fn()} onSaved={onSaved} />);
  return { onSaved, save: () => fireEvent.click(screen.getByText('Guardar sede')) };
}

describe('Foto de la sede', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => vi.clearAllMocks());

  it('se conserva si solo cambian los demás datos', async () => {
    const { onSaved, save } = setup();
    save();
    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ imageUrl: '/foto.jpg' })),
    );
    expect(setVenueImage).not.toHaveBeenCalled();
  });

  it('si no se puede quitar, avisa y guarda igual la sede', async () => {
    vi.mocked(setVenueImage).mockRejectedValue(new Error('red'));
    const { onSaved, save } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar imagen' }));
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(saveVenue).toHaveBeenCalled();
    expect(setVenueImage).toHaveBeenCalledWith(initial.id, null);
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('la foto no'), true);
  });
});
