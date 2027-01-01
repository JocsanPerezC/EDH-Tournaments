import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tournament } from '@/domain/types';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { NewTournament } from '@/features/tournaments/NewTournament';
import i18n from '@/i18n';

let tournaments: Tournament[] = [];
vi.mock('@/state/TournamentContext', () => ({
  useTournaments: () => ({ tournaments, ready: true }),
}));
vi.mock('@/state/AuthContext', () => ({ useAuth: () => ({ configured: false }) }));
vi.mock('@/components/layout/Layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/features/dashboard/useEventNames', () => ({ useEventNames: () => undefined }));
vi.mock('@/features/dashboard/useVenueNames', () => ({ useVenueNames: () => () => undefined }));

/** Los dos más antiguos siguen en juego. */
const make = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `t${index}`,
    ownerId: 'local-organizer',
    name: `Torneo ${index}`,
    format: 'Commander',
    status: index < 2 ? 'activo' : 'finalizado',
    createdAt: new Date(2026, 0, index + 1).toISOString(),
    players: [],
    rounds: [],
  })) as unknown as Tournament[];
const open = (url = '/dashboard/tournaments') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Dashboard view="tournaments" />
    </MemoryRouter>,
  );
const names = () =>
  screen.getAllByRole('article').map((card) => card.querySelector('strong')!.textContent);
const next = () => screen.getByRole('button', { name: i18n.t('app.pagination.next') });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('Mis torneos por páginas', () => {
  it('muestra 10, primero los que están en juego, y pasa de página', () => {
    tournaments = make(23);
    open();
    expect(names()).toHaveLength(10);
    expect(names().slice(0, 3)).toEqual(['Torneo 1', 'Torneo 0', 'Torneo 22']);
    fireEvent.click(next());
    fireEvent.click(next());
    expect(names()).toEqual(['Torneo 4', 'Torneo 3', 'Torneo 2']);
    expect(next()).toBeDisabled();
  });

  it('busca en todas las páginas y vuelve a la primera', () => {
    tournaments = make(23);
    open('/dashboard/tournaments?pagina=2');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Torneo 22' } });
    expect(names()).toEqual(['Torneo 22']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    expect(names()[0]).toBe('Torneo 1');
  });

  it('con 10 o menos no hay páginas, y avisa desde los 45', () => {
    tournaments = make(10);
    const { unmount } = open();
    expect(screen.queryByRole('navigation')).toBeNull();
    unmount();
    tournaments = make(45);
    open();
    expect(
      screen.getByText(i18n.t('app.tournamentLimit.near', { used: 45, total: 50 })),
    ).toBeInTheDocument();
  });
});

it('con 50 torneos, el aviso reemplaza al formulario', () => {
  tournaments = make(50);
  render(
    <MemoryRouter>
      <NewTournament />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole('heading', { name: i18n.t('app.tournamentLimit.title', { count: 50 }) }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).toBeNull();
});
