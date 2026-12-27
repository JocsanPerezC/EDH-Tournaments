import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/app/App';
import { showcaseTournament } from '@/features/showcase/fixtures/tournaments';
import { click, inDialog, press, resetBrowser, t, visit, wait } from '@/test/appFlow';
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
    const you = await screen.findByText(t('app.tournament.you'), {}, wait);
    expect(you.closest('section')).toHaveTextContent(ME);

    // Estadísticas: ganó su única ronda.
    visit('/estadisticas');
    const ledger = await screen.findByRole(
      'region',
      { name: t('app.playerStatistics.title') },
      wait,
    );
    expect(ledger).toHaveTextContent(t('app.playerStatistics.roundsPlayedValue', { count: 1 }));
    expect(
      within(ledger).getByText(
        t('app.playerStatistics.lastResult', { tournament: showcaseTournament.name, round: 1 }),
      ),
    ).toBeInTheDocument();

    // Historial: el torneo con su puesto. El contador se abre desde la cuenta.
    const mobile = screen.getByRole('navigation', { name: t('app.shell.mobileNavigation') });
    expect(
      within(mobile)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/dashboard', '/eventos', '/unirse', '/estadisticas', '/historial']);
    await press(within(mobile).getByRole('link', { name: t('app.shell.history') }));
    const row = await screen.findByRole(
      'link',
      { name: new RegExp(showcaseTournament.name) },
      wait,
    );
    expect(row).toHaveTextContent('#2');
    expect(row).toHaveAttribute('href', `/t/${showcaseTournament.publicSlug}`);
    await press(screen.getAllByRole('button', { name: new RegExp(ME) })[0]);
    expect(screen.getByRole('link', { name: t('app.shell.counter') })).toHaveAttribute(
      'href',
      '/contador',
    );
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
});
