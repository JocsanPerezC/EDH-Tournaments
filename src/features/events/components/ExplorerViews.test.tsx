import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { newEventDraft, type EventSeries } from '@/domain/events';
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

  it('no revela la dirección ni la distancia de una sede privada aunque el evento sea público', () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (resolve: PositionCallback) =>
          resolve({ coords: venue } as unknown as GeolocationPosition),
      },
    });
    try {
      render(
        <MemoryRouter initialEntries={['/eventos?view=map']}>
          <EventExplorer events={[{ ...event, venuePublic: false }]} venues={[]} />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole('button', { name: i18n.t('app.eventFields.nearby') }));
      expect(screen.getByRole('link')).toHaveAttribute('href', '/e/e1');
      expect(screen.queryByText(/km/)).toBeNull();
      expect(screen.getByText(i18n.t('app.eventFields.noPin', { count: 1 }))).toBeVisible();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'calle norte' } });
      expect(screen.queryByRole('link')).toBeNull();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'san carlos' } });
      expect(screen.getByRole('link')).toHaveAttribute('href', '/e/e1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('agrupa marcadores superpuestos y conserva los resultados sin coordenadas', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    try {
      render(
        <MemoryRouter initialEntries={['/eventos?tab=venues&view=map']}>
          <EventExplorer
            events={[]}
            venues={[
              venue,
              { ...venue, id: 'v2', name: 'El dado' },
              { ...venue, id: 'v3', name: 'Club', latitude: null, longitude: null },
            ]}
          />
        </MemoryRouter>,
      );
      expect(screen.getByText('Club')).toBeVisible();
      const pin = await screen.findByRole('button', {
        name: i18n.t('app.eventFields.cluster', { count: 2 }),
      });
      fireEvent.click(pin);
      const map = screen.getByRole('region', { name: i18n.t('app.eventFields.map') });
      expect(await within(map).findByRole('link', { name: /El dado/ })).toHaveAttribute(
        'href',
        '/s/v2',
      );
      expect(within(map).getByRole('link', { name: /La mesa/ })).toHaveAttribute('href', '/s/v1');
      fireEvent.click(screen.getByRole('button', { name: i18n.t('app.eventFields.list') }));
      expect(screen.queryByRole('region')).toBeNull();
      expect(screen.getAllByRole('link')).toHaveLength(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
