import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { TournamentLayout } from '@/features/tournaments/TournamentLayout';
import { showcaseTournament } from '@/features/showcase/fixtures/tournaments';
import { ShowcaseAuthProvider, ShowcaseTournamentProvider } from '@/features/showcase/providers';
import i18n from '@/i18n';

const base = '/tournaments/' + showcaseTournament.id;
function Address() {
  const { pathname, search } = useLocation();
  return <output>{pathname + search}</output>;
}
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[base + path]}>
      <ShowcaseAuthProvider>
        <ShowcaseTournamentProvider>
          <Routes>
            <Route path="/tournaments/:id/*" element={<TournamentLayout />} />
          </Routes>
          <Address />
        </ShowcaseTournamentProvider>
      </ShowcaseAuthProvider>
    </MemoryRouter>,
  );
const tab = (name: string) => screen.getByRole('tab', { name });
const address = () => document.querySelector('output')?.textContent;

describe('Franja de cada pantalla', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  it('lleva el nombre del torneo y marca la sección abierta', () => {
    const title = () => screen.getByRole('heading', { level: 1 });
    const marked = () =>
      screen.getByRole('navigation', { name: 'Navegación del torneo' }).querySelector('.is-active')
        ?.textContent;
    open('');
    expect(title()).toHaveTextContent(new RegExp('^' + showcaseTournament.name + '$'));
    expect(marked()).toBe('Resumen');
    cleanup();
    open('/rounds');
    expect(title()).toHaveTextContent(showcaseTournament.name + ': Rondas');
    expect(marked()).toBe('Rondas');
    cleanup();
    open('/settings');
    expect(title()).toHaveTextContent(showcaseTournament.name + ': Ajustes');
  });
});

describe('Resumen de un torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  it('el camino abre la ronda que se toca', () => {
    open('');
    fireEvent.click(screen.getByRole('link', { name: /^Ronda 1/ }));
    expect(address()).toBe(base + '/rounds');
    expect(screen.getByRole('button', { name: /^Ronda 1/ })).toHaveAttribute(
      'aria-current',
      'step',
    );
  });

  it('la información se guarda al cambiarla', () => {
    open('');
    expect(screen.queryByRole('button', { name: 'Guardar información' })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Información del torneo' }), {
      target: { value: 'Trae tus dados' },
    });
    expect(screen.getByRole('button', { name: 'Guardar información' })).toBeVisible();
  });
});

describe('Rondas de un torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  it('el menú explica cómo se generan', () => {
    open('/rounds');
    fireEvent.click(screen.getByRole('button', { name: /^Opciones de la ronda/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cómo se generan las rondas' }));
    expect(screen.getByRole('dialog', { name: 'Cómo se generan las rondas' })).toBeVisible();
  });
});

describe('Clasificación de un torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  it('abre en la tabla y cambia a las estadísticas', () => {
    const { container } = open('/standings');
    expect(tab('Tabla')).toHaveAttribute('aria-selected', 'true');
    expect(container.querySelector('.standings-board')).not.toBeNull();
    fireEvent.click(tab('Estadísticas'));
    expect(address()).toBe(base + '/standings?view=statistics');
    expect(container.querySelector('.battle-ledger')).not.toBeNull();
    expect(container.querySelector('.standings-board')).toBeNull();
    fireEvent.click(tab('Tabla'));
    expect(address()).toBe(base + '/standings');
  });

  it('el enlace viejo de estadísticas abre su pestaña', () => {
    open('/statistics');
    expect(address()).toBe(base + '/standings?view=statistics');
    expect(tab('Estadísticas')).toHaveAttribute('aria-selected', 'true');
  });
});
