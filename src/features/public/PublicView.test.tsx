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

describe('Enlace de Companion en la página pública del torneo', () => {
  const link = 'https://magic.wizards.com/en/products/companion-app?shortCode=';
  const button = () => screen.findByRole('link', { name: 'Abrir en Companion' });

  it('usa el del evento si el torneo no tiene uno propio', async () => {
    open({ companionUrl: '', eventCompanionUrl: link + 'EVENTO1' });
    expect(await button()).toHaveAttribute('href', link + 'EVENTO1');
  });

  it('sin evento la base manda null y la página abre igual', async () => {
    open({ venueId: 'v1', companionUrl: '', eventCompanionUrl: null });
    expect(await screen.findByRole('link', { name: 'Ver sede' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Abrir en Companion' })).toBeNull();
  });

  it('prefiere el propio', async () => {
    open({ companionUrl: link + 'TORNEO1', eventCompanionUrl: link + 'EVENTO1' });
    expect(await button()).toHaveAttribute('href', link + 'TORNEO1');
  });
});

describe('Foto de los ganadores en la página pública del torneo', () => {
  const photo = { name: /foto de los ganadores/ };

  it('sale sobre el podio cuando el torneo terminó', async () => {
    open({ status: 'finalizado', winnersImageUrl: '/ganadores.jpg' });
    expect(await screen.findByRole('link', photo)).toHaveAttribute('href', '/ganadores.jpg');
  });

  it('no sale si no hay foto', async () => {
    open({ status: 'finalizado' });
    await screen.findByRole('heading', { name: 'Clasificación' });
    expect(screen.queryByRole('link', photo)).toBeNull();
  });
});
