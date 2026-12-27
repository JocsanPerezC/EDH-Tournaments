import { render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TournamentVenueField } from '@/components/venues/TournamentVenueField';
import { listVenues } from '@/data/venueRepository';
import { showcaseVenues } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';

vi.mock('@/data/venueRepository', () => ({ listVenues: vi.fn() }));

const [venue] = showcaseVenues;
const addButton = () => screen.queryByRole('button', { name: 'Agregar sede' });

describe('Sede de un torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listVenues).mockResolvedValue({ venues: [venue], canPublish: true });
  });

  it('quien organiza elige entre sus sedes y puede agregar otra', async () => {
    render(<TournamentVenueField />);
    expect(await screen.findByRole('button', { name: /Sede \(opcional\)/ })).toBeTruthy();
    expect(listVenues).toHaveBeenCalledWith(undefined);
    expect(addButton()).toBeTruthy();
  });

  it('la administración ve las sedes del dueño, con la suya elegida, y no crea otras', async () => {
    const { container } = render(<TournamentVenueField initial={venue.id} ownerId="owner" />);
    expect(
      (await screen.findByRole('button', { name: /Sede \(opcional\)/ })).textContent,
    ).toContain(venue.name);
    expect(container.querySelector<HTMLInputElement>('[name=venueId]')?.value).toBe(venue.id);
    expect(listVenues).toHaveBeenCalledWith('owner');
    expect(addButton()).toBeNull();
  });

  it('avisa si el dueño no tiene sedes', async () => {
    vi.mocked(listVenues).mockResolvedValue({ venues: [], canPublish: true });
    render(<TournamentVenueField ownerId="owner" />);
    expect(await screen.findByText(/aún no tiene sedes/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
