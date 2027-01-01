import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthenticatedShell } from '@/components/layout/AuthenticatedShell';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import i18n from '@/i18n';

const t = (key: string) => i18n.t(key);
const show = (
  props: Partial<Parameters<typeof AuthenticatedShell>[0]> = {},
  player = false,
  path = '/',
) =>
  render(
    <MemoryRouter initialEntries={[path]}>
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
      '/perfil',
      '/sedes',
      '/configuracion',
    ]);
    expect(menu.getByRole('button', { name: t('app.shell.signOut') })).toBeInTheDocument();
  });

  it.each([
    {
      who: 'quien organiza',
      player: false,
      items: ['home', 'myTournaments', 'app.events.mine', 'app.venues.title', 'create'],
    },
    {
      who: 'quien juega',
      player: true,
      items: ['home', 'app.events.explore', 'counter', 'joinTournament'],
    },
  ])('en la cabecera de $who la acción destacada va al final', ({ player, items }) => {
    show({}, player);
    const menu = screen.getByRole('navigation', { name: t('app.shell.navigation') });
    expect([...menu.querySelectorAll('a, button')].map((item) => item.textContent)).toEqual(
      items.map((key) => t(key.includes('.') ? key : `app.shell.${key}`)),
    );
  });

  it('no ofrece Crear a quien juega', () => {
    show({}, true);
    expect(screen.queryByRole('button', { name: t('app.shell.create') })).toBeNull();
  });

  it.each([
    { inside: 'tournament', path: '/tournaments/t1/rounds', back: '/dashboard/tournaments' },
    { inside: 'event', path: '/eventos/e1/fechas', back: '/eventos' },
  ] as const)('dentro de un $inside el menú es el mismo y marca su lista', (props) => {
    const names = [t('app.shell.navigation'), t('app.shell.mobileNavigation')];
    const menus = () => names.map((name) => screen.getByRole('navigation', { name }));
    const options = () => menus().map((menu) => menu.textContent);
    show();
    const outside = options();
    cleanup();
    show({ inside: props.inside }, false, props.path);
    expect(options()).toEqual(outside);
    for (const menu of menus())
      expect(menu.querySelector('a.is-active')).toHaveAttribute('href', props.back);
    expect(within(screen.getByRole('main')).getByRole('link')).toHaveAttribute('href', props.back);
  });

  it('en Administración las secciones van en un sidebar que se contrae', () => {
    show({ sidebarSections: { title: 'Consola', render: (collapsed) => String(collapsed) } });
    expect(screen.queryByRole('navigation', { name: t('app.shell.navigation') })).toBeNull();
    expect(screen.getByText('false')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t('app.shell.collapseNavigation') }));
    expect(screen.getByText('true')).toBeInTheDocument();
  });

  it('abre la guía desde el menú de la cuenta', () => {
    show();
    fireEvent.click(screen.getAllByRole('button', { name: /Organizador demo|organizador/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: t('app.shell.guide') }));
    expect(screen.getByRole('dialog', { name: t('app.tournamentGuide.title') })).toBeVisible();
  });
});
