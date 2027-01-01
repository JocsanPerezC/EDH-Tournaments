import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { newEventDraft, type EventSeries } from '@/domain/events';
import { eventLocation, newVenueDraft } from '@/domain/venues';
import { EventExplorer } from '@/features/events/components/EventExplorer';
import { EventForm } from '@/features/events/components/EventForm';
import i18n from '@/i18n';

const venue = {
  ...newVenueDraft(),
  id: 'venue-1',
  isPublic: true,
  name: 'El dado',
  province: 'Alajuela',
  canton: 'San Carlos',
  district: 'Quesada',
};
const sample: EventSeries = {
  ...newEventDraft(),
  ...eventLocation(venue),
  id: 'sample',
  name: 'Liga de los sábados',
  exceptions: [],
  completed: 2,
  activeDates: [],
};
const field = (name: string) => screen.getByLabelText(i18n.t(`app.eventFields.${name}`));

describe('EventForm', () => {
  it('permite extender la serie, conserva su estado y excluye la información histórica', () => {
    const onSave = vi.fn();
    render(
      <EventForm
        venues={[venue]}
        initial={{ ...sample, status: 'paused', target: 4 }}
        onSave={onSave}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    fireEvent.change(field('target'), { target: { value: '8' } });
    fireEvent.click(field('frequency'));
    fireEvent.click(screen.getByRole('option', { name: i18n.t('app.eventFields.monthly') }));
    fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: sample.id,
        status: 'paused',
        weekdays: [],
        frequency: 'monthly',
        target: 8,
      }),
      undefined,
    );
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('completed');
  });

  it('solo guarda enlaces de Companion que sean de Wizards', () => {
    const onSave = vi.fn();
    render(
      <EventForm
        venues={[venue]}
        initial={sample}
        onSave={onSave}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    const link = screen.getByLabelText(i18n.t('app.companion.label'));
    const submit = () => fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    fireEvent.change(link, { target: { value: 'https://ejemplo.com' } });
    submit();
    expect(screen.getByText(i18n.t('app.companion.error'))).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(link, { target: { value: 'magic.wizards.com/en/companion' } });
    submit();
    expect(onSave.mock.calls[0][0]).toMatchObject({
      companionUrl: 'https://magic.wizards.com/en/companion',
    });
  });

  it('busca la zona horaria y guarda el idioma de los nombres', () => {
    const onSave = vi.fn();
    render(
      <EventForm
        venues={[venue]}
        initial={{ ...sample, timeZone: 'America/Costa_Rica' }}
        onSave={onSave}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    const zone = field('timeZone');
    expect(zone).toHaveValue('America/Costa Rica');
    fireEvent.click(zone);
    fireEvent.change(zone, { target: { value: 'zzz' } });
    expect(screen.getByText(i18n.t('app.eventFields.noTimeZone'))).toBeVisible();
    fireEvent.keyDown(zone, { key: 'Escape' });
    expect(zone).toHaveValue('America/Costa Rica');
    fireEvent.click(zone);
    fireEvent.change(zone, { target: { value: 'méxico city' } });
    fireEvent.keyDown(zone, { key: 'Enter' });
    expect(zone).toHaveValue('America/Mexico City');
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    expect(onSave.mock.calls[0][0]).toMatchObject({
      timeZone: 'America/Mexico_City',
      language: i18n.language.startsWith('en') ? 'en' : 'es',
    });
  });

  it('avisa si la hora no es la del país de la sede y permite corregirla', () => {
    const onSave = vi.fn();
    render(
      <EventForm
        venues={[{ ...venue, country: 'ES' }]}
        initial={{ ...sample, timeZone: 'America/Costa_Rica' }}
        onSave={onSave}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    const button = () =>
      screen.queryByRole('button', {
        name: i18n.t('app.eventFields.useZone', { zone: 'Europe/Madrid' }),
      });
    fireEvent.click(button()!);
    expect(button()).toBeNull();
    fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    expect(onSave.mock.calls[0][0]).toMatchObject({ timeZone: 'Europe/Madrid', country: 'ES' });
  });

  it('marca la fecha final inválida y la falta de sede sin enviar el formulario', () => {
    const onSave = vi.fn();
    render(
      <EventForm venues={[]} initial={sample} onSave={onSave} busy={false} onCancel={vi.fn()} />,
    );
    fireEvent.click(field('duration'));
    fireEvent.click(screen.getByRole('option', { name: i18n.t('app.eventFields.until.date') }));
    fireEvent.change(field('endsOn'), { target: { value: '2000-01-01' } });
    fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    expect(screen.getByText(i18n.t('app.eventFields.endError'))).toBeVisible();
    expect(screen.getByText(i18n.t('app.venues.required'))).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });
  it('quita el lugar elegido, ofrece agregar una sede y exige elegir una al guardar', () => {
    const onSave = vi.fn();
    render(
      <EventForm
        venues={[venue]}
        initial={sample}
        onSave={onSave}
        onVenueAdded={vi.fn()}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    const button = (key: string) => screen.queryByRole('button', { name: i18n.t(key) });
    expect(button('app.venues.add')).toBeNull();
    fireEvent.click(button('app.venues.unset')!);
    expect(button('app.venues.unset')).toBeNull();
    expect(button('app.venues.add')).toBeVisible();
    fireEvent.submit(document.querySelector('form')!);
    expect(screen.getByText(i18n.t('app.venues.required'))).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('cambia de sede sin sustituir el nombre del evento', () => {
    const onSave = vi.fn();
    const other = {
      ...venue,
      id: 'venue-2',
      name: 'La mesa',
      district: 'Pital',
      latitude: 10.4,
      longitude: -84.2,
    };
    render(
      <EventForm
        venues={[venue, other]}
        initial={sample}
        onSave={onSave}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    expect(field('venue')).toHaveTextContent(venue.name);
    fireEvent.click(field('venue'));
    fireEvent.click(screen.getByRole('option', { name: /La mesa/ }));
    fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ ...eventLocation(other), name: sample.name }),
      undefined,
    );
  });
  it('deja «Más opciones» plegadas al crear y las abre si ahí falta algo', async () => {
    render(<EventForm venues={[venue]} onSave={vi.fn()} busy={false} onCancel={vi.fn()} />);
    const more = document.querySelector('details')!;
    expect(more.open).toBe(false);
    fireEvent.change(field('name'), { target: { value: 'Liga' } });
    fireEvent.change(screen.getByLabelText(i18n.t('app.companion.label')), {
      target: { value: 'https://ejemplo.com' },
    });
    fireEvent.submit(document.querySelector('form')!);
    expect(more.open).toBe(true);
    expect(screen.getByText(i18n.t('app.companion.error'))).toBeVisible();
  });
  it('conserva los lugares de juego si aún no existe el directorio', () => {
    const onSave = vi.fn();
    render(
      <EventForm
        venues={null}
        initial={{ ...sample, venueId: undefined }}
        onSave={onSave}
        busy={false}
        onCancel={vi.fn()}
      />,
    );
    expect(field('venue')).toHaveValue(venue.name);
    fireEvent.click(screen.getByText(i18n.t('app.tournament.saveChanges')));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ venue: venue.name, province: venue.province }),
      undefined,
    );
  });
});

describe('EventExplorer', () => {
  it('pide ubicación solo al solicitarla y ordena por distancia hasta desactivarla', () => {
    const nearby = { latitude: 10.32, longitude: -84.43 };
    const getCurrentPosition = vi.fn((resolve) => resolve({ coords: nearby }));
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
    try {
      render(
        <MemoryRouter>
          <EventExplorer
            events={[
              sample,
              { ...sample, id: 'far', canton: 'Otra', latitude: 9.9, longitude: -84 },
              { ...sample, id: 'near', ...nearby },
            ]}
          />
        </MemoryRouter>,
      );
      const order = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));
      const choose = (name: string) => {
        fireEvent.click(screen.getByRole('combobox', { name: i18n.t('app.eventFields.near') }));
        fireEvent.click(screen.getByRole('option', { name: i18n.t(name) }));
      };
      expect(getCurrentPosition).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.menu') }));
      choose('app.eventFields.nearby');
      expect(order()).toEqual(['/e/near', '/e/sample', '/e/far']);
      choose('app.eventFields.anywhere');
      expect(order()).toEqual(['/e/sample', '/e/far', '/e/near']);
      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('filtra por zona sin acentos, omite fechas canceladas y limita los resultados a eventos públicos', () => {
    const other = {
      ...sample,
      id: 'other',
      name: 'Pauper',
      province: 'San José',
      canton: 'San José',
    };
    const events: EventSeries[] = [
      sample,
      other,
      { ...sample, id: 'private', visibility: 'private' },
      { ...sample, id: 'unlisted', visibility: 'unlisted' },
      {
        ...sample,
        id: 'missed',
        target: 3,
        exceptions: [{ date: sample.startsOn, status: 'cancelled', players: 0 }],
      },
    ];
    render(
      <MemoryRouter>
        <EventExplorer events={events} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('link')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('app.dashboard.filters.menu') }));
    fireEvent.change(field('date'), { target: { value: sample.startsOn } });
    expect(screen.getAllByRole('link')).toHaveLength(2);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'san jose' } });
    expect(screen.getByRole('link')).toHaveAttribute('href', '/e/other');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'quesada' } });
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
});
