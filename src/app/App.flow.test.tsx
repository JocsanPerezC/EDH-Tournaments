import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/app/App';
import type { Tournament } from '@/domain/types';
import { click, confirm, resetBrowser, t, visit, wait } from '@/test/appFlow';

// La app completa, como la usa quien organiza: rutas, pantallas y estado, sin Supabase.
vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: false,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));
vi.mock('@vercel/analytics/react', () => ({ Analytics: () => null }));
// La vista pública lee de Supabase: aquí recibe el torneo que guardó el modo demo.
vi.mock('@/data/tournamentRepository', async (original) => ({
  ...(await original<object>()),
  loadPublicTournament: async (slug: string) => saved().find((item) => item.publicSlug === slug),
}));

const saved = (): Tournament[] =>
  JSON.parse(localStorage.getItem('torneos-tcg.tournaments.v1') ?? '[]');
const tournament = () => saved().find((item) => item.name === 'Liga del sábado')!;
const table = (number: number) =>
  screen
    .getByRole('heading', { name: t('app.common.table', { number }) })
    .closest<HTMLElement>('.game-table')!;

/** Anota que ganó `winner` con 3 puntos y guarda la mesa. */
function saveTable(number: number, winner: string) {
  const pod = within(table(number));
  fireEvent.click(pod.getByRole('radio', { name: winner }));
  fireEvent.change(pod.getByRole('spinbutton', { name: new RegExp(winner) }), {
    target: { value: '3' },
  });
  fireEvent.click(pod.getByRole('button', { name: t('app.tournament.saveTable', { number }) }));
}

const seatedNames = (round: number) => {
  const { players, rounds } = tournament();
  return rounds[round - 1].pods.map((pod) =>
    pod.playerIds.map((id) => players.find((player) => player.id === id)!.name),
  );
};

describe('El recorrido de quien organiza', () => {
  beforeEach(resetBrowser);
  afterEach(cleanup);

  it('crea un torneo, juega sus rondas, lo finaliza y se ve en la página pública', async () => {
    window.history.replaceState({}, '', '/tournaments/new');
    render(<App />);

    // Crear.
    fireEvent.change(await screen.findByLabelText(t('app.common.name'), {}, wait), {
      target: { value: 'Liga del sábado' },
    });
    fireEvent.change(screen.getByLabelText(t('app.createTournament.rounds')), {
      target: { value: '2' },
    });
    await click('app.createTournament.create');
    await waitFor(() => expect(tournament()).toBeDefined());
    const { id, publicSlug } = tournament();
    // Sin elegir nada es privado: no se publica en Explorar.
    expect(tournament()).toMatchObject({ format: 'Commander', isPublic: true });
    expect(tournament().isListed).toBeFalsy();
    await waitFor(() => expect(window.location.pathname).toBe(`/tournaments/${id}`), wait);

    // Jugadores.
    visit(`/tournaments/${id}/players`);
    await click('app.tournament.addPlayers');
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByRole('textbox'), {
      target: { value: 'Ana\nBruno\nCarla\nDiego\nElena\nFelipe\nGabriela\nHugo' },
    });
    fireEvent.click(dialog.getByRole('button', { name: t('app.tournament.addPlayers') }));
    expect(await screen.findByText('Hugo')).toBeInTheDocument();

    // Rondas: generar, iniciar y terminar salen siempre del mismo botón.
    visit(`/tournaments/${id}/rounds`);
    const winners: string[] = [];
    for (const number of [1, 2]) {
      await click('app.tournament.generateRound');
      await click('app.tournament.startRound');
      const tables = seatedNames(number);
      expect(tables.flat()).toHaveLength(8);

      saveTable(1, tables[0][0]);
      // Falta una mesa: la ronda no se termina.
      await click('app.tournament.endRound');
      await confirm('app.tournament.endRound');
      expect(tournament().rounds[number - 1].status).toBe('activa');

      saveTable(2, tables[1][0]);
      winners.push(tables[0][0], tables[1][0]);
      await click('app.tournament.endRound');
      await confirm('app.tournament.endRound');
      expect(tournament().rounds[number - 1].status).toBe('completada');
    }
    // Al terminar la última, la app lleva a la clasificación: cada victoria dio 3 puntos.
    await waitFor(
      () => expect(window.location.pathname).toBe(`/tournaments/${id}/standings`),
      wait,
    );
    const [, first] = within(await screen.findByRole('table')).getAllByRole('row');
    const best = Math.max(...winners.map((name) => winners.filter((n) => n === name).length));
    expect(within(first).getByText(String(best * 3), { selector: 'strong' })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: t('app.common.optionsFor', { name: t('app.tournament.standings') }),
      }),
    );
    expect(
      screen.getByRole('button', { name: t('app.tournament.shareStandingsAction') }),
    ).toBeInTheDocument();

    // Las rondas anteriores se pueden volver a ver y ya no se genera otra.
    visit(`/tournaments/${id}/rounds`);
    const firstRound = await screen.findByRole('button', {
      name: new RegExp(t('app.common.round', { number: 1 })),
    });
    fireEvent.click(firstRound);
    expect(firstRound).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByRole('button', { name: t('app.tournament.generateRound') })).toBeNull();

    // Finalizar: se puede al pie de la clasificación, sin ir a Ajustes.
    visit(`/tournaments/${id}/standings`);
    await click('app.tournament.finishTournament');
    await confirm('app.tournament.finishTournament');
    await waitFor(() => expect(tournament().status).toBe('finalizado'));
    expect(
      screen.queryByRole('button', { name: t('app.tournament.finishTournament') }),
    ).not.toBeInTheDocument();

    // La página pública abre en la clasificación final.
    visit(`/t/${publicSlug}`);
    expect(
      await screen.findByRole('heading', { name: t('app.public.standings') }, wait),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Liga del sábado');
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(9);
    // En un torneo público, cualquiera puede compartir el enlace o la imagen de la clasificación.
    expect(screen.getByRole('button', { name: t('app.common.share') })).toBeInTheDocument();

    // En su perfil: la dirección de antes lleva a las estadísticas, y el historial dice quién ganó.
    visit('/estadisticas');
    const history = await screen.findByRole('tab', { name: t('app.friends.player.history') }, wait);
    expect(window.location.pathname).toBe('/perfil');
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(
      await screen.findByRole('region', { name: t('app.organizerStatistics.title') }, wait),
    ).toBeInTheDocument();
    fireEvent.click(history);
    const row = await screen.findByRole('link', { name: /Liga del sábado/ }, wait);
    expect(row).toHaveAttribute('href', `/tournaments/${id}/standings`);
    expect(winners.some((name) => row.textContent!.includes(name))).toBe(true);
  }, 40_000);

  it('crea un torneo público con otro formato y luego lo vuelve privado', async () => {
    window.history.replaceState({}, '', '/tournaments/new');
    render(<App />);
    fireEvent.change(await screen.findByLabelText(t('app.common.name'), {}, wait), {
      target: { value: 'Liga del sábado' },
    });
    const format = new RegExp(`^${t('app.createTournament.format')}:`);
    fireEvent.click(screen.getByRole('button', { name: format }));
    fireEvent.click(screen.getByRole('option', { name: 'Oathbreaker' }));
    const visibility = (value: string) =>
      screen.getByRole('radio', { name: t(`app.eventFields.${value}`) });
    expect(visibility('private')).toBeChecked();
    fireEvent.click(visibility('public'));
    await click('app.createTournament.create');
    await waitFor(() => expect(tournament()).toBeDefined());
    expect(tournament()).toMatchObject({ format: 'Oathbreaker', isListed: true });

    const { id } = tournament();
    await waitFor(() => expect(window.location.pathname).toBe(`/tournaments/${id}`), wait);
    visit(`/tournaments/${id}/settings`);
    expect(await screen.findByRole('button', { name: format }, wait)).toHaveTextContent(
      'Oathbreaker',
    );
    expect(visibility('public')).toBeChecked();
    fireEvent.click(visibility('private'));
    fireEvent.submit(visibility('private').closest('form')!);
    await waitFor(() => expect(tournament().isListed).toBe(false));
    expect(tournament()).toMatchObject({ format: 'Oathbreaker', isPublic: true });
  });
});
