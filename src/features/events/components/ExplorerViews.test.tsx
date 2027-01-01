import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { newEventDraft, type EventSeries } from '@/domain/events';
import type { PublicTournament } from '@/domain/publicTournaments';
import { homeCountry } from '@/domain/countries';
import { newVenueDraft, eventLocation } from '@/domain/venues';
import { EventExplorer } from '@/features/events/components/EventExplorer';
import i18n from '@/i18n';

const venue = {
  ...newVenueDraft(),
  name: 'La mesa',
  id: 'v1',
  isPublic: true,
  province: 'Alajuela',
  canton: 'San Carlos',
  district: 'Quesada',
  address: 'Calle Norte',
  latitude: 10.34,
  longitude: -84.4,
};
const event: EventSeries = {
  ...newEventDraft(),
  ...eventLocation(venue),
  name: 'Sábados',
  id: 'e1',
  activeDates: [],
  completed: 0,
  exceptions: [],
};

describe('Explorar sedes y eventos', () => {
  it('navega con flechas, conserva filtros por pestaña y muestra sedes públicas aunque no tengan eventos', () => {
    const other = {
      ...venue,
      name: 'Café Sol',
      id: 'v2',
      province: 'San José',
      canton: 'San José',
      district: 'Carmen',
    };
    render(
      <MemoryRouter>
        <EventExplorer
          events={[event]}
          venues={[venue, other, { ...venue, id: 'v3', isPublic: false, name: 'Casa' }]}
        />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sabados' } });
    const [events, venues] = screen.getAllByRole('tab');
    fireEvent.keyDown(events, { key: 'ArrowRight' });
    expect(venues).toHaveFocus();
    expect(venues).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.queryByText('Casa')).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'san jose' } });
    expect(screen.getByRole('link')).toHaveAttribute('href', '/s/v2');
    fireEvent.keyDown(venues, { key: 'Home' });
    expect(screen.getByRole('searchbox')).toHaveValue('sabados');
    expect(screen.getByRole('link')).toHaveAttribute('href', '/e/e1');
  });

  it('busca torneos públicos por nombre, sede y formato, con o sin sede', () => {
    const tournament: PublicTournament = {
      id: 't1',
      name: 'Noche de cEDH',
      format: 'cEDH',
      publicSlug: 'noche',
      createdAt: '2026-12-01T00:00:00Z',
      plannedRounds: 3,
      maxPlayers: 16,
      players: 5,
      rounds: 2,
      place: venue,
    };
    const homeless = {
      ...tournament,
      id: 't2',
      name: 'En casa',
      format: 'Oathbreaker',
      publicSlug: 'casa',
      createdAt: '2026-12-02T00:00:00Z',
      rounds: 0,
      place: null,
    };
    render(
      <MemoryRouter initialEntries={['/eventos?tab=tournaments']}>
        <EventExplorer events={[event]} venues={[venue]} tournaments={[tournament, homeless]} />
      </MemoryRouter>,
    );
    const found = () => screen.queryAllByRole('link').map((link) => link.getAttribute('href'));
    const search = (value: string) =>
      fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(found()).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Noche de cEDH/ })).toHaveTextContent('5');
    search('la mesa');
    expect(found()).toEqual(['/t/noche']);
    search('casa');
    expect(found()).toEqual(['/t/casa']);
    search('');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.menu') }));
    fireEvent.click(screen.getByRole('radio', { name: 'Oathbreaker' }));
    expect(found()).toEqual(['/t/casa']);
  });

  it('separa lo de las sedes que sigue y filtra solo esas, sin mover las tarjetas', () => {
    const other = { ...venue, id: 'v2', name: 'Café Sol' };
    const follows = { venues: [other], toggle: vi.fn() };
    const show = (tab: string) => (
      <MemoryRouter initialEntries={['/eventos?tab=' + tab]}>
        <EventExplorer
          events={[
            { ...event, venueId: 'v1' },
            { ...event, id: 'e2', name: 'Domingos', venueId: 'v2' },
          ]}
          venues={[venue, other]}
          follows={follows}
        />
      </MemoryRouter>
    );
    const { unmount } = render(show('events'));
    const hrefs = (key: string) =>
      within(screen.getByRole('list', { name: i18n.t('app.eventFields.' + key) }))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));
    expect(hrefs('fromFollowed')).toEqual(['/e/e2']);
    expect(hrefs('otherEvents')).toEqual(['/e/e1']);
    unmount();

    render(show('venues'));
    expect(screen.queryByText(i18n.t('app.eventFields.fromFollowed'))).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.menu') }));
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('app.eventFields.onlyFollowed') }));
    expect(screen.getByRole('link')).toHaveAttribute('href', '/s/v2');
    fireEvent.click(screen.getByRole('button', { name: /Café Sol/ }));
    expect(follows.toggle).toHaveBeenCalledWith(other);
  });

  it('elige una ciudad, muestra lo más cercano primero y limita la distancia', () => {
    const abroad = homeCountry() === 'JP' ? 'MX' : 'JP';
    const away = { province: 'Norte', canton: 'Lejana', latitude: 35, longitude: 139 };
    const nearby = { province: 'Alajuela', canton: 'Grecia', latitude: 10.07, longitude: -84.31 };
    render(
      <MemoryRouter initialEntries={['/eventos?tab=venues']}>
        <EventExplorer
          events={[]}
          venues={[
            { ...venue, ...away, id: 'lejos', name: 'A lo lejos', country: abroad },
            { ...venue, country: homeCountry() },
            { ...venue, ...nearby, id: 'cerca', name: 'Cerca', country: homeCountry() },
          ]}
        />
      </MemoryRouter>,
    );
    const order = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(order()).toEqual(['/s/cerca', '/s/v1', '/s/lejos']); // Primero el propio país.
    fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.menu') }));
    const near = screen.getByRole('combobox', { name: i18n.t('app.eventFields.near') });
    fireEvent.click(near);
    fireEvent.change(near, { target: { value: 'lejana' } });
    fireEvent.keyDown(near, { key: 'Enter' });
    expect(order()[0]).toBe('/s/lejos');
    fireEvent.click(
      screen.getByRole('radio', { name: i18n.t('app.eventFields.within', { km: 50 }) }),
    );
    expect(order()).toEqual(['/s/lejos']);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.clear') }));
    expect(order()).toHaveLength(3);
  });

  it('no revela la dirección ni la distancia de una sede privada aunque el evento sea público', () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (resolve: PositionCallback) =>
          resolve({ coords: venue } as unknown as GeolocationPosition),
      },
    });
    try {
      render(
        <MemoryRouter initialEntries={['/eventos']}>
          <EventExplorer events={[{ ...event, venuePublic: false }]} venues={[]} />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.menu') }));
      fireEvent.click(screen.getByRole('combobox', { name: i18n.t('app.eventFields.near') }));
      fireEvent.click(screen.getByRole('option', { name: i18n.t('app.eventFields.nearby') }));
      expect(screen.getByRole('link')).toHaveAttribute('href', '/e/e1');
      // Cierra la ventana, que ofrece distancias en km.
      fireEvent.click(
        screen.getByRole('button', { name: i18n.t('app.dashboard.filters.show', { count: 1 }) }),
      );
      expect(screen.queryByText(/km/)).toBeNull();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'calle norte' } });
      expect(screen.queryByRole('link')).toBeNull();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'san carlos' } });
      expect(screen.getByRole('link')).toHaveAttribute('href', '/e/e1');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
