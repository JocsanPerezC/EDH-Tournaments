import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { localDate, newEventDraft, type EventSeries } from '@/domain/events';
import type { Tournament } from '@/domain/types';
import { OrganizerHome } from '@/features/dashboard/components/OrganizerHome';
import { showcaseTournament } from '@/features/showcase/fixtures/tournaments';
import i18n from '@/i18n';

// Sin Supabase (modo demo) no hay menú con «Crear»: lo ofrece el encabezado.
vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
}));

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = Date.parse(localDate(zone));
const inDays = (days: number) => new Date(today + days * 86400000);
const series = (id: string, days: number): EventSeries => ({
  ...newEventDraft(),
  id,
  name: id,
  timeZone: zone,
  startsOn: inDays(0).toISOString().slice(0, 10),
  weekdays: [inDays(days).getUTCDay()],
  exceptions: [],
  completed: 0,
  activeDates: [],
});
const home = (tournaments: Tournament[], events: EventSeries[]) =>
  render(
    <MemoryRouter>
      <OrganizerHome tournaments={tournaments} events={events} ready />
    </MemoryRouter>,
  );

describe('Inicio del organizador', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('pone primero el torneo que ya se está jugando y muestra todos los activos', () => {
    const waiting = {
      ...showcaseTournament,
      id: 'espera',
      name: 'En espera',
      rounds: [],
      createdAt: '2099-01-01T00:00:00Z',
    };
    home([waiting, showcaseTournament], []);
    const [first, second] = screen.getAllByRole('article');
    expect(within(first).getByRole('heading')).toHaveTextContent(showcaseTournament.name);
    expect(within(second).getByRole('heading')).toHaveTextContent('En espera');
  });

  it('sin torneos activos destaca la próxima fecha y filtra la semana por día', () => {
    home([], [series('Lejano', 3), series('Cercano', 1)]);
    const card = screen.getByRole('article');
    expect(within(card).getByRole('heading')).toHaveTextContent('Cercano');
    expect(card).toHaveTextContent(/mañana/i);
    const days = within(screen.getByRole('group', { name: 'Tu semana' })).getAllByRole('button');
    expect(days).toHaveLength(7);
    expect(days[2]).toBeDisabled();
    fireEvent.click(days[3]);
    expect(days[3]).toHaveAttribute('aria-pressed', 'true');
    const list = screen.getAllByRole('listitem');
    expect(list).toHaveLength(1);
    expect(list[0]).toHaveTextContent('Lejano');
  });

  it('guía a una cuenta nueva y, sin menú, ofrece crear torneo o evento', () => {
    home([], []);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    expect(screen.getByRole('link', { name: 'Crear torneo' })).toHaveAttribute(
      'href',
      '/tournaments/new',
    );
  });
});
