import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { EventBoard } from '@/features/events/components/EventBoard';
import { showcaseEventDetail } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';

const board = (organizer: boolean, url = '/', event = showcaseEventDetail) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <EventBoard
        event={event}
        busy={false}
        onEdit={vi.fn()}
        onChange={organizer ? () => Promise.resolve() : undefined}
      />
    </MemoryRouter>,
  );

describe('Pestañas del evento', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('recorre las tres pestañas con el teclado', () => {
    board(true);
    const [info, standings, history] = screen.getAllByRole('tab');
    expect(info).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(info, { key: 'ArrowRight' });
    expect(standings).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Clasificación general' })).toBeVisible();
    fireEvent.keyDown(standings, { key: 'End' });
    expect(history).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Historial de jornadas' })).toBeVisible();
    fireEvent.keyDown(history, { key: 'ArrowRight' });
    expect(info).toHaveFocus();
  });

  it('muestra los puntos de cada fecha y deja vacías las que faltan', () => {
    board(true, '/?tab=standings');
    const table = screen.getByRole('region', { name: 'Puntos por fecha' });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers).toHaveLength((showcaseEventDetail.target ?? 0) + 2);
    const [, first] = within(table).getAllByRole('row');
    const cells = within(first).getAllByRole('cell');
    const values = cells.map((cell) => parseInt(cell.textContent || '0', 10));
    expect(values.slice(0, -1).reduce((a, b) => a + b, 0)).toBe(values.at(-1));
    expect(cells.at(-2)).toBeEmptyDOMElement();
  });

  it('abre la pestaña de la URL y no muestra la administración al jugador', () => {
    board(false, '/?tab=history');
    expect(screen.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Información' }));
    expect(screen.queryByRole('button', { name: 'Opciones del evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cancelar fecha/ })).toBeNull();
  });

  it('reúne la administración en el menú y lo cierra con Escape', () => {
    board(true);
    const options = screen.getByRole('button', { name: 'Opciones del evento' });
    fireEvent.click(options);
    expect(screen.getByRole('button', { name: 'Editar evento' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar evento' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(options);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
  });
});

describe('Lo que importa ahora del evento', () => {
  const [first, second] = showcaseEventDetail.tournaments;
  const open = { ...second, status: 'activo' as const, rounds: [] };

  it('lleva a quien organiza al siguiente paso de la jornada abierta', () => {
    board(true, '/', { ...showcaseEventDetail, tournaments: [first, open] });
    expect(screen.getByRole('progressbar')).toHaveAttribute('value');
    expect(screen.getByRole('link', { name: 'Generar ronda 1' })).toHaveAttribute(
      'href',
      '/tournaments/' + open.id + '/rounds',
    );
    expect(screen.getByRole('link', { name: 'Abrir torneo' })).toHaveAttribute(
      'href',
      '/tournaments/' + open.id,
    );
  });

  it('muestra quién ganó al terminar y abre la clasificación', () => {
    board(true, '/', { ...showcaseEventDetail, status: 'ended' });
    expect(screen.getByRole('heading', { name: 'Primer lugar del evento' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Ver clasificación' }));
    expect(screen.getByRole('tab', { name: 'Clasificación' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('ofrece reanudar un evento en pausa solo a quien organiza', () => {
    const paused = { ...showcaseEventDetail, status: 'paused' as const };
    const { unmount } = board(true, '/', paused);
    expect(screen.getByRole('button', { name: 'Reanudar' })).toBeVisible();
    unmount();
    board(false, '/', paused);
    expect(screen.queryByRole('button', { name: 'Reanudar' })).toBeNull();
  });
});
