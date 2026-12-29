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

  it.each([
    {
      who: 'quien organiza',
      player: false,
      items: ['create', 'home', 'myTournaments', 'app.events.mine', 'statistics'],
    },
    {
      who: 'quien juega',
      player: true,
      items: ['joinTournament', 'home', 'app.events.explore', 'counter'],
    },
  ])('en el sidebar de $who la acción destacada va de primera', ({ player, items }) => {
    show({}, player);
    const sidebar = screen.getByRole('navigation', { name: t('app.shell.navigation') });
    expect([...sidebar.querySelectorAll('a, button')].map((item) => item.textContent)).toEqual(
      items.map((key) => t(key.includes('.') ? key : `app.shell.${key}`)),
    );
  });

  it('no ofrece Crear dentro de un torneo ni a quien juega', () => {
    show({ tournament: { id: 't1', name: 'Torneo' } });
    expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
    cleanup();
    show({}, true);
    expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
  });

  it.each([
    {
      props: { event: { id: 'e1', name: 'Sábados' } },
      nav: 'app.shell.eventNavigation',
      back: '/eventos',
      base: '/eventos/e1',
      paths: ['', '/fechas', '/clasificacion', '/estadisticas', '/configuracion'],
    },
    {
      props: { tournament: { id: 't1', name: 'Sábados' } },
      nav: 'app.shell.tournamentNavigation',
      back: '/dashboard/tournaments',
      base: '/tournaments/t1',
      paths: ['', '/players', '/rounds', '/standings', '/settings'],
    },
  ])(
    'dentro de $base, volver va arriba de la página; el sidebar y la barra, solo secciones',
    ({ props, nav, back, base, paths }) => {
      show(props);
      const hrefs = (root: Element) =>
        [...root.querySelectorAll('a')].map((link) => link.getAttribute('href'));
      const [sidebar, bar] = screen.getAllByRole('navigation', { name: t(nav) }).map(hrefs);
      const sections = paths.map((path) => base + path);
      expect(sidebar).toEqual(sections);
      expect(bar).toEqual(sections);
      expect(hrefs(screen.getByRole('main'))).toEqual([back]);
      expect(screen.getByText('Sábados')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
    },
  );

  it('abre la guía desde el menú de la cuenta', () => {
    show();
    fireEvent.click(screen.getAllByRole('button', { name: /Organizador demo|organizador/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: t('app.shell.guide') }));
    expect(screen.getByRole('dialog', { name: t('app.tournamentGuide.title') })).toBeVisible();
  });
});
