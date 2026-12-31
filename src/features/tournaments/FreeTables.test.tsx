import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FREE_TABLES_ROUNDS } from '@/domain/freeTables';
import type { Tournament } from '@/domain/types';
import { FreeTables } from '@/features/tournaments/FreeTables';
import i18n from '@/i18n';
import { AuthContext, type AuthStore } from '@/state/AuthContext';
import { TournamentProvider, useTournaments } from '@/state/TournamentContext';

vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));

const tournament: Tournament = {
  id: 'casual',
  ownerId: 'local-organizer',
  name: 'Tarde casual',
  format: 'Commander',
  information: '',
  freeTables: true,
  plannedRounds: FREE_TABLES_ROUNDS,
  status: 'activo',
  isPublic: true,
  publicSlug: 'casual',
  maxPlayers: 32,
  maxTables: 8,
  tracksKills: false,
  players: ['Ana', 'Beto', 'Caro', 'Dani', 'Eva'].map((name, index) => ({
    id: name,
    name,
    active: true,
    tieBreaker: index,
  })),
  rounds: [],
  createdAt: '2026-12-30T18:00:00.000Z',
};
const auth = { user: null, isSuperAdmin: false } as unknown as AuthStore;
function Host() {
  const { tournaments } = useTournaments();
  return tournaments[0] ? <FreeTables tournament={tournaments[0]} /> : null;
}
const open = async (path = '/') => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={auth}>
        <TournamentProvider>
          <Host />
        </TournamentProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Libres' });
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const free = () =>
  within(screen.getByRole('heading', { name: 'Libres' }).parentElement!)
    .queryAllByRole('listitem')
    .map((item) => item.querySelector('strong')?.textContent);

describe('Mesas de un torneo sin rondas', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('torneos-tcg.tournaments.v1', JSON.stringify([tournament]));
  });
  afterEach(cleanup);

  it('arma una mesa, anota el resultado y las personas quedan libres', async () => {
    await open();
    expect(screen.getByText('Ninguna mesa jugando')).toBeInTheDocument();
    tap('Armar mesa');
    const dialog = within(screen.getByRole('dialog', { name: 'Armar la mesa 1' }));
    // Sugiere cuatro; quitar a alguien pide completar la mesa.
    const picked = () => dialog.getAllByRole<HTMLInputElement>('checkbox', { checked: true });
    expect(picked()).toHaveLength(4);
    fireEvent.click(picked()[0]);
    expect(dialog.getByRole('button', { name: 'Falta 1' })).toBeDisabled();
    fireEvent.click(dialog.getByRole('radio', { name: '3' }));
    expect(picked()).toHaveLength(3);
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Empezar mesa' }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('1 mesa jugando')).toBeInTheDocument();
    expect(free()).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Armar mesa' })).toBeDisabled();

    tap('Anotar resultado');
    fireEvent.click(screen.getByRole('radio', { name: 'Ana' }));
    await act(async () => tap('Guardar mesa 1'));
    await waitFor(() => expect(screen.getByText('Ganó Ana')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Guardar mesa 1' })).toBeNull();
    expect(screen.getByText('Ninguna mesa jugando')).toBeInTheDocument();
    // Quienes no han jugado van primero.
    expect(free().slice(0, 2)).toEqual(['Dani', 'Eva']);
    expect(free()).toHaveLength(5);
  });

  it('con parejas fijas arma dos parejas y anota un resultado por pareja', async () => {
    localStorage.setItem(
      'torneos-tcg.tournaments.v1',
      JSON.stringify([
        {
          ...tournament,
          format: 'Dual Commander',
          fixedPairs: true,
          players: ['Ana', 'Beto', 'Caro', 'Dani', 'Eva', 'Fabi', 'Gus'].map((name, index) => ({
            id: name,
            name,
            active: true,
            tieBreaker: index,
            pairId: name === 'Gus' ? undefined : `p${Math.floor(index / 2)}`,
          })),
        },
      ]),
    );
    await open();
    expect(screen.getByText('3 parejas libres')).toBeInTheDocument();
    expect(screen.getByText(/1 persona sin pareja/)).toBeInTheDocument();
    tap('Armar mesa');
    const dialog = within(screen.getByRole('dialog', { name: 'Armar la mesa 1' }));
    const picked = () => dialog.getAllByRole<HTMLInputElement>('checkbox', { checked: true });
    expect(picked()).toHaveLength(2);
    // No se elige cuántos juegan: siempre son dos parejas.
    expect(dialog.queryByRole('radio')).toBeNull();
    fireEvent.click(picked()[0]);
    expect(dialog.getByRole('button', { name: 'Falta 1 pareja' })).toBeDisabled();
    fireEvent.click(dialog.getByRole('checkbox', { name: /Ana y Beto/ }));
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Empezar mesa' }));
    });
    expect(free()).toEqual(['Eva y Fabi']);

    tap('Anotar resultado');
    fireEvent.click(screen.getByRole('radio', { name: 'Ana y Beto' }));
    await act(async () => tap('Guardar mesa 1'));
    await waitFor(() => expect(screen.getByText('Ganaron Ana y Beto')).toBeInTheDocument());
    expect(free()).toHaveLength(3);
  });

  it('desde el Resumen llega con la ventana abierta, y una mesa se puede cancelar', async () => {
    await open('/?armar');
    await act(async () => tap('Empezar mesa'));
    expect(free()).toHaveLength(1);
    tap('Opciones de la mesa 1');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar mesa' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Cancelar la mesa 1' })).getByRole('button', {
        name: 'Cancelar mesa',
      }),
    );
    expect(free()).toHaveLength(5);
  });
});
