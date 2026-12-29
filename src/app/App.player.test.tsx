import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/app/App';
import { showcaseEvents, showcaseVenues } from '@/features/showcase/fixtures/events';
import { showcaseTournament } from '@/features/showcase/fixtures/tournaments';
import { click, confirm, inDialog, press, resetBrowser, t, visit, wait } from '@/test/appFlow';
import { createPlayerBackend, PLAYER } from '@/test/fakePlayerBackend';

// La app completa, como la usa un jugador con cuenta, contra un Supabase de mentira.
const backend = vi.hoisted(() => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
  return { client: undefined as unknown };
});
vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: true,
  loadSupabase: async () => backend.client,
  hasStoredSession: () => true,
  onRequestFailure: () => {},
}));
vi.mock('@vercel/analytics/react', () => ({ Analytics: () => null }));
vi.mock('@/features/auth/components/GoogleAuthButton', () => ({ GoogleAuthButton: () => null }));
vi.mock('@/lib/decks/scryfall', () => ({
  searchCommanders: async () => ['Krenko, Mob Boss'],
  getCommander: async (name: string) => ({ name, colors: 'R' }),
  loadArtists: async () => ({}),
  loadCommanderArt: async () => ({}),
}));

const CODE = 'K7Q2M9';
const ME = 'Ana Rojas';
const path = () => window.location.pathname;
const type = (label: string | RegExp, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });

describe('El recorrido de quien juega', () => {
  let fake: ReturnType<typeof createPlayerBackend>;
  beforeEach(() => {
    resetBrowser();
    fake = createPlayerBackend(showcaseTournament, CODE, ME);
    backend.client = fake.client;
  });
  afterEach(cleanup);

  it('entra con la invitación, elige mazo, ve su mesa y sus estadísticas', async () => {
    // Sin sesión, la invitación lleva a entrar y luego se completa sola.
    window.history.replaceState({}, '', `/unirse/${CODE}`);
    render(<App />);
    await screen.findByLabelText(t('app.common.email'), {}, wait);
    expect(path()).toBe('/login');
    type(t('app.common.email'), PLAYER.email);
    type(t('app.common.password'), PLAYER.password);
    fireEvent.submit(screen.getByLabelText(t('app.common.email')).closest('form')!);
    await waitFor(() => expect(path()).toBe('/dashboard'), wait);
    expect(fake.state.joined).toBe(true);
    expect(
      await screen.findByRole('heading', { name: showcaseTournament.name }, wait),
    ).toBeInTheDocument();
    expect(screen.getByText(t('app.decks.noDeck'))).toBeInTheDocument();

    // Agrega un mazo: un enlace de otra página no se acepta.
    visit('/mazos');
    await click('app.decks.add');
    const form = await inDialog();
    fireEvent.input(form.getByLabelText(t('app.decks.name')), { target: { value: 'Goblins' } });
    const url = form.getByLabelText(t('app.decks.url'));
    fireEvent.input(url, { target: { value: 'https://ejemplo.com/mazo' } });
    await press(form.getByRole('button', { name: t('app.common.save') }));
    expect(url).toHaveAttribute('aria-invalid', 'true');
    expect(fake.state.decks).toHaveLength(0);
    fireEvent.input(url, { target: { value: 'https://moxfield.com/decks/abc123' } });
    fireEvent.change(form.getByRole('combobox'), { target: { value: 'Krenko' } });
    await press(await form.findByRole('button', { name: 'Krenko, Mob Boss' }));
    await press(form.getByRole('button', { name: t('app.common.save') }));
    expect(await screen.findByRole('heading', { name: 'Goblins' })).toBeInTheDocument();

    // Lo elige para el torneo.
    visit('/dashboard');
    await click('app.decks.choose');
    const picker = await inDialog();
    await press(await picker.findByRole('radio', { name: /Goblins/ }));
    await press(picker.getByRole('button', { name: t('app.decks.useDeck') }));
    expect(await screen.findByRole('button', { name: t('app.decks.change') })).toBeInTheDocument();
    expect(screen.getByText('Goblins')).toBeInTheDocument();

    // Empieza el torneo: el panel dice su mesa y con quién juega, y el mazo ya no se cambia.
    fake.state.started = true;
    visit('/mazos');
    await screen.findByRole('heading', { name: 'Goblins' });
    visit('/dashboard');
    expect(await screen.findByText(t('app.common.table', { number: 1 }), {}, wait)).toBeVisible();
    expect(screen.getByText(/Bruno Vega.*Carla Mora.*Diego León/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('app.decks.change') })).toBeNull();

    // En la página del torneo se reconoce a sí mismo.
    await press(screen.getByRole('link', { name: t('app.playerDashboard.openTournament') }));
    expect(path()).toBe(`/t/${showcaseTournament.publicSlug}`);
    const you = await screen.findByText(t('app.tournament.you'), { selector: '.you-tag' }, wait);
    expect(you.closest('li')).toHaveTextContent(ME);

    // Sus estadísticas están en el perfil, y el enlace de antes lleva ahí: ganó su única ronda.
    visit('/estadisticas');
    const ledger = await screen.findByRole(
      'region',
      { name: t('app.playerStatistics.title') },
      wait,
    );
    // Su carta lleva el arte del mazo con el que se inscribió y su récord.
    expect(within(ledger).getAllByText('Krenko, Mob Boss')).not.toHaveLength(0);
    expect(within(ledger).getByText('1/0')).toBeInTheDocument();
    expect(
      within(ledger).getByRole('heading', { name: showcaseTournament.name }),
    ).toBeInTheDocument();

    // La navegación de quien juega: cuatro destinos y la cuenta, con Unirse en el centro.
    const mobile = screen.getByRole('navigation', { name: t('app.shell.mobileNavigation') });
    expect(
      within(mobile)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/dashboard', '/eventos', '/unirse', '/contador']);

    // El historial es la otra pestaña: el torneo con su puesto. El enlace de antes lleva ahí.
    visit('/historial');
    expect(await screen.findByRole('tab', { name: t('app.shell.history') }, wait)).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(path()).toBe('/perfil');
    const row = await screen.findByRole(
      'link',
      { name: new RegExp(showcaseTournament.name) },
      wait,
    );
    expect(row).toHaveTextContent('#2');
    expect(row).toHaveAttribute('href', `/t/${showcaseTournament.publicSlug}`);

    // «Volver» regresa a donde se abrió el torneo, también después de cambiar de pestaña.
    await press(row);
    await press(await screen.findByRole('tab', { name: t('app.tournament.standings') }, wait));
    expect(
      screen.getByRole('link', { name: t('app.common.backTo', { place: t('app.shell.history') }) }),
    ).toHaveAttribute('href', '/perfil?view=history');
  }, 40_000);

  it('escribe el código a mano: avisa si no sirve y ofrece elegir mazo al entrar', async () => {
    fake.signIn();
    fake.state.decks.push({ id: 'mazo-1', name: 'Goblins', url: 'https://moxfield.com/decks/a' });
    window.history.replaceState({}, '', '/unirse');
    render(<App />);
    await screen.findByRole('button', { name: t('app.join.scanQr') }, wait);
    const code = screen.getByLabelText(t('app.join.code'));

    await click('app.join.open');
    expect(code).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(code, { target: { value: 'AAAAAA' } });
    await click('app.join.open');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invitation is not available');
    expect(fake.state.joined).toBe(false);

    // En minúsculas también vale.
    fireEvent.change(code, { target: { value: CODE.toLowerCase() } });
    await click('app.join.open');
    await press(await screen.findByRole('radio', { name: /Goblins/ }));
    await click('app.decks.useDeck');
    await waitFor(() => expect(path()).toBe('/dashboard'));
    expect(fake.state.deckId).toBe('mazo-1');
    expect(await screen.findByText('Goblins', {}, wait)).toBeInTheDocument();
  }, 40_000);

  it('acepta a un amigo, ve su página, lo quita y agrega a otro desde el torneo', async () => {
    fake.signIn();
    fake.state.received = ['Luna'];
    window.history.replaceState({}, '', '/amigos');
    render(<App />);

    // Aceptar pasa la solicitud a la lista.
    await press(
      await screen.findByRole(
        'button',
        { name: t('app.friends.acceptName', { name: 'Luna' }) },
        wait,
      ),
    );
    await screen.findByRole('link', { name: /Luna/ }, wait);
    expect(screen.queryByText(t('app.friends.received'))).toBeNull();

    // El buscador avisa cuando no hay nadie.
    const search = screen.getByLabelText(t('app.friends.search'));
    fireEvent.change(search, { target: { value: 'xyz' } });
    expect(screen.getByText(t('app.friends.noMatch', { query: 'xyz' }))).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'lu' } });
    expect(screen.getByRole('link', { name: /Luna/ })).toBeInTheDocument();

    // Un apodo vacío, desconocido o que ya es amigo lo dice junto al campo.
    await click('app.friends.add');
    const dialog = await inDialog();
    const nickname = dialog.getByLabelText(t('app.common.nickname'));
    for (const [value, message] of [
      ['', t('app.auth.errors.required')],
      ['Nadie', t('app.friends.errors.not_found')],
    ]) {
      fireEvent.change(nickname, { target: { value } });
      await press(dialog.getByRole('button', { name: t('app.friends.send') }));
      expect(await dialog.findByRole('alert')).toHaveTextContent(message);
      expect(nickname).toHaveAttribute('aria-invalid', 'true');
    }
    fireEvent.keyDown(document, { key: 'Escape' });

    // Su página, y quitarlo de amigos: el perfil vuelve a salir como privado.
    await press(screen.getByRole('link', { name: /Luna/ }));
    expect(path()).toBe('/u/Luna');
    await screen.findByRole('tab', { name: t('app.friends.player.decks') }, wait);
    await press(screen.getByRole('button', { name: t('app.common.optionsFor', { name: 'Luna' }) }));
    await press(screen.getByRole('button', { name: t('app.friends.remove') }));
    await confirm('app.friends.removeShort');
    expect(await screen.findByText(t('app.friends.privateProfile'))).toBeInTheDocument();
    expect(fake.state.friends).toHaveLength(0);

    // Desde el torneo, el nombre de quien tiene cuenta abre su ficha.
    fake.state.started = true;
    visit(`/t/${showcaseTournament.publicSlug}`);
    const rival = showcaseTournament.players.find(
      ({ name, hasAccount }) => hasAccount && name !== ME,
    )!.name;
    await press((await screen.findAllByRole('button', { name: rival }, wait))[0]);
    const card = await inDialog();
    expect(await card.findByText(t('app.friends.privateProfile'))).toBeInTheDocument();
    await press(card.getByRole('button', { name: t('app.friends.add') }));
    expect(await card.findByText(t('app.friends.requestSent'))).toBeInTheDocument();
    expect(fake.state.sent).toEqual([rival]);
  }, 40_000);

  it('sin cuenta, un enlace compartido se abre; para ir a otra página hay que entrar', async () => {
    fake.state.venues = showcaseVenues;
    fake.state.events = showcaseEvents;
    const [event] = showcaseEvents;
    window.history.replaceState({}, '', '/s/' + event.venueId);
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: showcaseVenues[0].name }, wait);
    expect(
      screen.queryByRole('button', { name: new RegExp(t('app.venues.follow.start')) }),
    ).toBeNull();

    // El evento de esa sede es otra página: pide entrar y luego lleva ahí.
    await press(screen.getByRole('link', { name: t('app.events.backToEvent') }));
    await screen.findByLabelText(t('app.common.email'), {}, wait);
    expect(path()).toBe('/login');
    expect(screen.getByText(t('app.auth.sharedDescription'))).toBeInTheDocument();
    type(t('app.common.email'), PLAYER.email);
    type(t('app.common.password'), PLAYER.password);
    fireEvent.submit(screen.getByLabelText(t('app.common.email')).closest('form')!);
    await waitFor(() => expect(path()).toBe('/e/' + event.id), wait);
    expect(await screen.findByRole('heading', { level: 1, name: event.name }, wait)).toBeVisible();
  }, 40_000);

  describe('Seguir sedes', () => {
    const [mesa, dado] = showcaseVenues;
    const follow = (on: boolean) => t('app.venues.follow.' + (on ? 'on' : 'start'));
    const button = (name: string, on: boolean) =>
      screen.findByRole('button', { name: follow(on) + ' ' + name }, wait);
    const openApp = (route: string) => {
      fake.signIn();
      fake.state.venues = showcaseVenues;
      fake.state.events = showcaseEvents;
      window.history.replaceState({}, '', route);
      render(<App />);
    };

    it('sigue una sede y la ve en Inicio y primero en Explorar; la quita y lo deshace', async () => {
      openApp('/dashboard');
      // Sin seguir ninguna, el Inicio invita a buscar una.
      await press(
        await screen.findByRole(
          'link',
          { name: new RegExp(t('app.playerDashboard.latest.findVenue')) },
          wait,
        ),
      );
      expect(path()).toBe('/eventos');
      await press(await button(dado.name, false));
      expect(fake.state.follows).toEqual([dado.id]);
      expect(await button(dado.name, true)).toHaveAttribute('aria-pressed', 'true');

      // El aviso lleva a Explorar, con lo de su sede en su grupo.
      await click('app.venues.follow.explore');
      const mine = await screen.findByRole(
        'list',
        { name: t('app.eventFields.fromFollowed') },
        wait,
      );
      const ofDado = showcaseEvents.filter((event) => event.venueId === dado.id);
      expect(within(mine).getAllByRole('link')).toHaveLength(ofDado.length);

      visit('/dashboard');
      const row = await screen.findByRole('link', { name: new RegExp(dado.name) }, wait);
      expect(row).toHaveAttribute('href', '/s/' + dado.id);
      expect(row).toHaveTextContent(t('app.playerDashboard.latest.venue'));

      // En la página de la sede deja de seguirla y se arrepiente.
      visit('/s/' + dado.id);
      await press(await button(dado.name, true));
      expect(fake.state.follows).toEqual([]);
      await click('app.venues.follow.undo');
      expect(fake.state.follows).toEqual([dado.id]);
      expect(await button(dado.name, true)).toBeInTheDocument();
    }, 40_000);

    it('vuelve a como estaba si no se pudo guardar', async () => {
      openApp('/eventos?tab=venues');
      fake.state.failing = ['set_venue_follow'];
      await press(await button(mesa.name, false));
      expect(await screen.findByText(t('app.venues.follow.failed'))).toBeInTheDocument();
      expect(await button(mesa.name, false)).toHaveAttribute('aria-pressed', 'false');
      // Los avisos viven fuera de la app: se cierra para que no lo vea la prueba siguiente.
      await click('app.toast.close');
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    }, 40_000);

    it('sin la migración, la app funciona igual y no ofrece seguir', async () => {
      fake.state.missing = ['get_followed_venues', 'set_venue_follow', 'get_my_last_event'];
      openApp('/eventos?tab=venues');
      await screen.findByRole('link', { name: new RegExp(mesa.name) }, wait);
      expect(screen.queryByRole('button', { name: new RegExp(follow(false)) })).toBeNull();
      visit('/dashboard');
      await screen.findByRole('heading', { name: t('app.playerDashboard.latest.title') }, wait);
      expect(screen.queryByText(t('app.playerDashboard.latest.findVenue'))).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    }, 40_000);
  });
});
