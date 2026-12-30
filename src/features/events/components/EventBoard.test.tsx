import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { EventBoard } from '@/features/events/components/EventBoard';
import { showcaseEventDetail } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';

const board = (url = '/', event = showcaseEventDetail) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <EventBoard event={event} />
    </MemoryRouter>,
  );

describe('Pestañas del evento', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('recorre las tres pestañas con el teclado', () => {
    board();
    const [info, standings, history] = screen.getAllByRole('tab');
    expect(info).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(info, { key: 'ArrowRight' });
    expect(standings).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Clasificación general' })).toBeVisible();
    fireEvent.keyDown(standings, { key: 'End' });
    expect(history).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Anteriores' })).toBeVisible();
    fireEvent.keyDown(history, { key: 'ArrowRight' });
    expect(info).toHaveFocus();
  });

  it('muestra los puntos de cada fecha y deja vacías las que faltan', () => {
    board('/?tab=standings');
    expect(screen.queryByRole('region', { name: 'Puntos por fecha' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Por fecha' }));
    expect(screen.queryByRole('heading', { name: 'Clasificación general' })).toBeNull();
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
    board('/?tab=history');
    expect(screen.getByRole('tab', { name: 'Fechas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Próximas' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Opciones/ })).toBeNull();
  });

  it('muestra los comandantes más jugados al elegirlos', () => {
    board('/?tab=standings');
    fireEvent.click(screen.getByRole('tab', { name: 'Comandantes' }));
    expect(screen.getByRole('heading', { name: 'Comandantes más jugados' })).toBeVisible();
  });
});

describe('Lo que importa ahora del evento', () => {
  it('muestra quién ganó al terminar y abre la clasificación', () => {
    board('/', { ...showcaseEventDetail, status: 'ended' });
    expect(screen.getByRole('heading', { name: 'Primer lugar del evento' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Ver clasificación' }));
    expect(screen.getByRole('tab', { name: 'Clasificación' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('no ofrece reanudar un evento en pausa', () => {
    board('/', { ...showcaseEventDetail, status: 'paused' });
    expect(screen.getByRole('heading', { name: 'En pausa' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reanudar' })).toBeNull();
  });
});
