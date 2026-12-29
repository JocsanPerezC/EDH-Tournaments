import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthenticatedShell } from '@/components/layout/AuthenticatedShell';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import i18n from '@/i18n';

const t = (key: string) => i18n.t(key);
const show = (props: Partial<Parameters<typeof AuthenticatedShell>[0]> = {}, player = false) =>
  render(
    <MemoryRouter>
      <ShowcaseAuthProvider player={player}>
        <AuthenticatedShell {...props}>
          <p>Contenido</p>
        </AuthenticatedShell>
      </ShowcaseAuthProvider>
    </MemoryRouter>,
  );

describe('Navegación de quien organiza', () => {
  afterEach(cleanup);

  it('lleva Crear en el centro de la barra de celular, con torneo y evento', () => {
    show();
    const bar = screen.getByRole('navigation', { name: t('app.shell.mobileNavigation') });
    const items = [...bar.querySelectorAll('a, button')];
    expect(items.map((item) => [...item.children].at(-1)?.textContent)).toEqual([
      t('app.shell.home'),
      t('app.shell.tournamentsShort'),
      t('app.shell.create'),
      t('app.events.short'),
      t('app.shell.account'),
    ]);
    fireEvent.click(within(bar).getByRole('button', { name: t('app.shell.create') }));
    const menu = within(screen.getByRole('group', { name: t('app.shell.create') }));
    expect(menu.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/tournaments/new',
      '/eventos/nuevo',
    ]);
  });

  it('abre la cuenta desde la barra, con lo que no cabe en ella', () => {
    show();
    const bar = within(screen.getByRole('navigation', { name: t('app.shell.mobileNavigation') }));
    fireEvent.click(bar.getByRole('button', { name: new RegExp(`^${t('app.shell.account')}`) }));
    const menu = within(bar.getByRole('group', { name: t('app.shell.account') }));
    expect(menu.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/sedes',
      '/estadisticas',
      '/configuracion',
    ]);
    expect(menu.getByRole('button', { name: t('app.shell.signOut') })).toBeInTheDocument();
  });

  it('conserva el nombre de Crear con el sidebar contraído', () => {
    show();
    const sidebar = screen.getByRole('navigation', { name: t('app.shell.navigation') });
    fireEvent.click(screen.getByRole('button', { name: t('app.shell.collapseNavigation') }));
    expect(
      within(sidebar).getByRole('button', { name: t('app.shell.create') }),
    ).toBeInTheDocument();
  });

  it('no ofrece Crear dentro de un torneo ni a quien juega', () => {
    show({ tournament: { id: 't1', name: 'Torneo' } });
    expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
    cleanup();
    show({}, true);
    expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
  });

  it('dentro de un evento muestra sus secciones, y en celular caben todas', () => {
    show({ event: { id: 'e1', name: 'Sábados' } });
    const [sidebar, bar] = screen
      .getAllByRole('navigation', { name: t('app.shell.eventNavigation') })
      .map((nav) => [...nav.querySelectorAll('a')].map((link) => link.getAttribute('href')));
    const sections = ['', '/fechas', '/clasificacion', '/estadisticas', '/configuracion'].map(
      (path) => '/eventos/e1' + path,
    );
    expect(sidebar).toEqual(['/eventos', ...sections]);
    expect(bar).toEqual(sections);
    expect(screen.getByText('Sábados')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
  });

  it('abre la guía desde el menú de la cuenta', () => {
    show();
    fireEvent.click(screen.getAllByRole('button', { name: /Organizador demo|organizador/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: t('app.shell.guide') }));
    expect(screen.getByRole('dialog', { name: t('app.tournamentGuide.title') })).toBeVisible();
  });
});
