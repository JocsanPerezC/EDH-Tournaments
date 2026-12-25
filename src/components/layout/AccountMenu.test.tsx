import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import i18n from '@/i18n';

const setup = (collapsed = false) =>
  render(
    <MemoryRouter>
      <ShowcaseAuthProvider>
        <AccountMenu placement="sidebar" collapsed={collapsed} />
        <a href="/fuera">Fuera</a>
      </ShowcaseAuthProvider>
    </MemoryRouter>,
  );

describe('Menú de la cuenta', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('abre, cierra con Escape y devuelve el foco al botón', () => {
    setup();
    const trigger = screen.getByRole('button');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Configuración' })).toHaveAttribute(
      'href',
      '/configuracion',
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('link', { name: 'Configuración' })).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('cierra al hacer clic fuera, al salir con el teclado y al elegir una opción', () => {
    setup();
    const trigger = screen.getByRole('button');
    const open = () => {
      fireEvent.click(trigger);
      return screen.getByRole('link', { name: 'Configuración' });
    };
    const closed = () => expect(trigger).toHaveAttribute('aria-expanded', 'false');
    open();
    fireEvent.mouseDown(screen.getByText('Fuera'));
    closed();
    fireEvent.blur(open(), { relatedTarget: screen.getByText('Fuera') });
    closed();
    fireEvent.click(open());
    closed();
  });

  it('contraído conserva un nombre accesible con el rol', () => {
    setup(true);
    expect(screen.getByRole('button')).toHaveAccessibleName(/, Organizador$/);
  });
});
