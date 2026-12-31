import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventDetail } from '@/domain/events';
import { EventDesk } from '@/features/events/components/EventDesk';
import { showcaseEventDetail } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';

vi.mock('@/data/venueRepository', async (original) => ({
  ...(await original<object>()),
  listVenues: async () => ({ canPublish: false, venues: null }),
}));
vi.mock('@/data/venuePermissionRepository', () => ({ loadSharedVenues: async () => [] }));

const onChange = vi.fn(() => Promise.resolve(true));
const onDelete = vi.fn(() => Promise.resolve());
const desk = (
  section?: Parameters<typeof EventDesk>[0]['section'],
  changes: Partial<EventDetail> = {},
  sidebar = true,
) =>
  render(
    <MemoryRouter>
      <EventDesk
        event={{ ...showcaseEventDetail, ...changes }}
        section={section}
        busy={false}
        sidebar={sidebar}
        onChange={onChange}
        onDelete={onDelete}
      />
    </MemoryRouter>,
  );
const panel = (name: string) =>
  within(screen.getByRole('heading', { name }).closest<HTMLElement>('.app-panel')!);
const [first, second] = showcaseEventDetail.tournaments;

beforeAll(() => i18n.changeLanguage('es'));
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('Resumen del evento para quien organiza', () => {
  it('lleva al siguiente paso de la jornada abierta', () => {
    const open = { ...second, status: 'activo' as const, rounds: [] };
    desk(undefined, { tournaments: [first, open] });
    expect(screen.getByRole('link', { name: 'Generar ronda 1' })).toHaveAttribute(
      'href',
      '/tournaments/' + open.id + '/rounds',
    );
    expect(screen.getByRole('link', { name: 'Abrir torneo' })).toHaveAttribute(
      'href',
      '/tournaments/' + open.id,
    );
  });

  it('con dos torneos abiertos dice de qué fecha es cada uno', () => {
    const open = (tournament: typeof first) => ({ ...tournament, status: 'activo' as const });
    desk(undefined, { tournaments: [open(first), open(second)] });
    expect(screen.getAllByText(/^Fecha \d/).length).toBeGreaterThanOrEqual(2);
    cleanup();
    desk(undefined, { tournaments: [first, open(second)] });
    expect(screen.queryByText(/^Fecha \d+ de/)).toBeNull();
  });

  it('muestra los tres primeros y lleva a la clasificación', () => {
    desk();
    const leading = panel('Van ganando');
    expect(leading.getAllByRole('listitem')).toHaveLength(3);
    expect(leading.getByRole('link', { name: 'Ver clasificación' })).toHaveAttribute(
      'href',
      `/eventos/${showcaseEventDetail.id}/clasificacion`,
    );
  });

  it('solo dice el estado y la visibilidad cuando no son los normales', () => {
    desk(undefined, { status: 'active', visibility: 'public' });
    expect(screen.queryByText('Público')).toBeNull();
    cleanup();
    desk(undefined, { status: 'active', visibility: 'private' });
    expect(screen.getByText('Privado')).toBeVisible();
  });

  it('abre la vista del jugador en otra pestaña, que se puede cerrar', () => {
    desk();
    const preview = screen.getByRole('link', { name: 'Ver como jugador' });
    expect(preview).toHaveAttribute('href', '/e/' + showcaseEventDetail.id);
    expect(preview).toHaveAttribute('target', '_blank');
    expect(preview).toHaveAttribute('rel', 'opener');
  });

  it('sin torneos jugados no inventa una tabla', () => {
    desk(undefined, { tournaments: [], completed: 0 });
    expect(screen.queryByRole('heading', { name: 'Van ganando' })).toBeNull();
  });

  it('reanuda un evento en pausa', () => {
    desk(undefined, { status: 'paused' });
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: 'active' }));
  });
});

describe('Fechas del evento', () => {
  it('cancela una fecha solo después de confirmarlo', () => {
    desk('fechas');
    const upcoming = panel('Próximas');
    expect(upcoming.getAllByText('Próxima')).toHaveLength(1);
    fireEvent.click(upcoming.getAllByRole('button', { name: /^Opciones de/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar fecha' }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar fecha' }),
    );
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ id: showcaseEventDetail.id }),
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });

  it('una jornada que ya empezó se puede abrir, pero no cancelar', () => {
    const playing = { ...second, status: 'activo' as const };
    desk('fechas', { tournaments: [first, playing], activeDates: [second.eventDate!] });
    const row = within(screen.getByText('Ahora').closest('li')!);
    expect(row.getByRole('link', { name: /^Abrir torneo/ })).toHaveAttribute(
      'href',
      '/tournaments/' + playing.id,
    );
    expect(row.queryByRole('button')).toBeNull();
  });

  it('las anteriores van de la más reciente a la primera, con las que no se jugaron', () => {
    desk('fechas', {
      exceptions: [
        { date: '2020-01-04', status: 'cancelled', players: 0 },
        { date: '2020-01-11', status: 'missed', players: 2 },
      ],
    });
    const rows = panel('Anteriores').getAllByRole('listitem');
    const dates = rows.map((row) => row.querySelector('time')!.dateTime);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(rows.at(-1)).toHaveTextContent('No se jugó');
    expect(rows.at(-2)).toHaveTextContent('2 inscripciones, no empezó');
    expect(
      within(rows[0])
        .getByRole('link', { name: /^Ver torneo/ })
        .getAttribute('href'),
    ).toMatch(/^\/tournaments\/.+\/standings$/);
  });

  it('muestra el nombre propio de un torneo renombrado', () => {
    desk('fechas', { tournaments: [{ ...first, name: 'Especial de Navidad' }, second] });
    expect(panel('Anteriores').getByText(/ · Especial de Navidad/)).toBeVisible();
  });

  it('una fecha futura cancelada sigue en las próximas, sin botón', () => {
    desk('fechas', { exceptions: [{ date: '2999-01-05', status: 'cancelled', players: 0 }] });
    const row = panel('Próximas').getAllByRole('listitem').at(-1)!;
    expect(row).toHaveTextContent('Cancelada');
    expect(within(row).queryByRole('button')).toBeNull();
    expect(panel('Anteriores').queryByText('Cancelada')).toBeNull();
  });

  it('sin total de torneos muestra más fechas de a seis', () => {
    desk('fechas', { target: null });
    const upcoming = panel('Próximas');
    expect(upcoming.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(upcoming.getByRole('button', { name: 'Ver más fechas' }));
    expect(upcoming.getAllByRole('listitem')).toHaveLength(12);
  });
});

describe('Ajustes del evento', () => {
  it('primero se finaliza y después se puede eliminar', () => {
    desk('configuracion');
    expect(screen.getByRole('button', { name: 'Eliminar evento' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar evento' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Finalizar evento' }),
    );
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: 'ended' }));
    cleanup();

    desk('configuracion', { status: 'ended' });
    expect(screen.queryByRole('heading', { name: 'Programación' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar evento' }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar evento' }),
    );
    expect(onDelete).toHaveBeenCalled();
  });

  it('se editan ahí mismo, sin cambiar el estado del evento', async () => {
    desk('configuracion', { status: 'paused' });
    fireEvent.change(await screen.findByLabelText('Nombre del evento'), {
      target: { value: 'Liga nueva' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Liga nueva', status: 'paused' }),
      undefined,
      undefined,
    );
  });

  it('pausa el evento', () => {
    desk('configuracion');
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: 'paused' }));
  });
});

it('en la demo, sin sidebar, las secciones están en la página', () => {
  desk('estadisticas', {}, false);
  const nav = screen.getByRole('navigation', { name: 'Navegación del evento' });
  expect(within(nav).getAllByRole('link')).toHaveLength(5);
  expect(screen.getByRole('heading', { name: /^Estadísticas/, level: 1 })).toBeVisible();
});
