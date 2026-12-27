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
  fireEvent.click(pod.getByRole('button', { name: t('app.tournament.saveTable') }));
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

    expect(screen.getByRole('button', { name: t('app.common.shareImage') })).toBeInTheDocument();

    // Las rondas anteriores se pueden volver a ver y ya no se genera otra.
    visit(`/tournaments/${id}/rounds`);
    await click('app.common.previous');
    expect(
      screen.getByText(t('app.tournament.roundOf', { number: 1, total: 2 })),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('app.tournament.generateRound') })).toBeNull();

    // Finalizar.
    visit(`/tournaments/${id}/settings`);
    await click('app.tournament.finishTournament');
    await confirm('app.tournament.finishTournament');
    await waitFor(() => expect(tournament().status).toBe('finalizado'));

    // La página pública abre en la clasificación final.
    visit(`/t/${publicSlug}`);
    expect(
      await screen.findByRole('heading', { name: t('app.public.standings') }, wait),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Liga del sábado');
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(9);
    // En un torneo público, cualquiera puede compartir la clasificación como imagen.
    expect(screen.getByRole('button', { name: t('app.common.shareImage') })).toBeInTheDocument();
  }, 40_000);

  it('crea un torneo público con otro formato y luego lo vuelve privado', async () => {
    window.history.replaceState({}, '', '/tournaments/new');
    render(<App />);
    fireEvent.change(await screen.findByLabelText(t('app.common.name'), {}, wait), {
      target: { value: 'Liga del sábado' },
    });
    fireEvent.change(screen.getByLabelText(t('app.createTournament.format')), {
      target: { value: 'Oathbreaker' },
    });
    const visibility = () => screen.getByLabelText(new RegExp(t('app.eventFields.visibility')));
    expect(visibility()).toHaveValue('private');
    fireEvent.change(visibility(), { target: { value: 'public' } });
    await click('app.createTournament.create');
    await waitFor(() => expect(tournament()).toBeDefined());
    expect(tournament()).toMatchObject({ format: 'Oathbreaker', isListed: true });

    const { id } = tournament();
    await waitFor(() => expect(window.location.pathname).toBe(`/tournaments/${id}`), wait);
    visit(`/tournaments/${id}/settings`);
    await screen.findByLabelText(t('app.createTournament.format'), {}, wait);
    expect(visibility()).toHaveValue('public');
    fireEvent.change(visibility(), { target: { value: 'private' } });
    fireEvent.submit(visibility().closest('form')!);
    await waitFor(() => expect(tournament().isListed).toBe(false));
    expect(tournament()).toMatchObject({ format: 'Oathbreaker', isPublic: true });
  });
});
