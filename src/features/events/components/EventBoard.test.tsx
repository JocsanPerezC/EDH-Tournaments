import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { EventBoard } from '@/features/events/components/EventBoard';
import { showcaseEventDetail } from '@/features/showcase/fixtures';
import i18n from '@/i18n';

const board = (organizer: boolean, url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <EventBoard
        event={showcaseEventDetail}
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
    expect(screen.getByRole('button', { name: 'Editar evento' })).toBeVisible();
    fireEvent.keyDown(info, { key: 'ArrowRight' });
    expect(standings).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Clasificación general' })).toBeVisible();
    fireEvent.keyDown(standings, { key: 'End' });
    expect(history).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Historial de jornadas' })).toBeVisible();
    fireEvent.keyDown(history, { key: 'ArrowRight' });
    expect(info).toHaveFocus();
  });

  it('abre la pestaña de la URL y no muestra la administración al jugador', () => {
    board(false, '/?tab=history');
    expect(screen.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Información' }));
    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cancelar fecha/ })).toBeNull();
  });
});
