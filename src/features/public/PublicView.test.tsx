import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadPublicTournament } from '@/data/tournamentRepository';
import type { Tournament } from '@/domain/types';
import { PublicView } from '@/features/public/PublicView';
import { showcaseTournament } from '@/features/showcase/fixtures/tournaments';
import i18n from '@/i18n';

vi.mock('@/data/tournamentRepository', () => ({ loadPublicTournament: vi.fn() }));
vi.mock('@/state/AuthContext', () => ({ useAuth: () => ({}) }));

const venuePlace = {
  name: 'La Taberna',
  canton: 'San Carlos',
  province: 'Alajuela',
  country: 'CR',
};
function open(changes: Partial<Tournament>) {
  vi.mocked(loadPublicTournament).mockResolvedValue({ ...showcaseTournament, ...changes });
  render(
    <MemoryRouter initialEntries={['/t/x']}>
      <Routes>
        <Route path="/t/:slug" element={<PublicView />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Sede en la página pública del torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('dice el nombre y la ciudad, con enlace a su página', async () => {
    open({ venueId: 'v1', venuePlace });
    const link = await screen.findByRole('link', { name: /La Taberna · San Carlos/ });
    expect(link).toHaveAttribute('href', '/s/v1');
  });

  it('sin el nombre conserva el enlace', async () => {
    open({ venueId: 'v1' });
    expect(await screen.findByRole('link', { name: 'Ver sede' })).toBeVisible();
  });
});
