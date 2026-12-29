import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadPublicTournament } from '@/data/tournamentRepository';
import { getPublicVenue } from '@/data/venueRepository';
import type { Tournament } from '@/domain/types';
import { newVenueDraft } from '@/domain/venues';
import { PublicView } from '@/features/public/PublicView';
import {
  showcaseBusyTournament,
  showcaseTournament,
} from '@/features/showcase/fixtures/tournaments';
import i18n from '@/i18n';

const store = vi.hoisted(() => ({ tournaments: [] }));
vi.mock('@/data/tournamentRepository', () => ({ loadPublicTournament: vi.fn() }));
vi.mock('@/lib/decks/scryfall', () => ({ loadArtists: async () => ({}) }));
vi.mock('@/data/venueRepository', () => ({ getPublicVenue: vi.fn() }));
vi.mock('@/state/TournamentContext', () => ({ useTournaments: () => store }));
vi.mock('@/state/AuthContext', () => ({ useAuth: () => ({}) }));

const venuePlace = {
  name: 'La Taberna',
  canton: 'San Carlos',
  province: 'Alajuela',
  country: 'CR',
};
function open(changes: Partial<Tournament>, path = '/t/x') {
  vi.mocked(loadPublicTournament).mockResolvedValue({ ...showcaseTournament, ...changes });
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/t/:slug" element={<PublicView />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Sede en la página pública del torneo', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('dice el nombre y la ciudad, con enlace a su página', async () => {
    open({ venueId: 'v1', venuePlace });
    const link = await screen.findByRole('link', { name: /La Taberna · San Carlos/ });
    expect(link).toHaveAttribute('href', '/s/v1');
  });

  it('al tocarla se abre en una ventana, sin salir del torneo', async () => {
    vi.mocked(getPublicVenue).mockResolvedValue({
      ...newVenueDraft(),
      id: 'v1',
      name: 'La Taberna',
      address: '100 m norte del parque',
      events: [],
      tournaments: [],
    });
    open({ venueId: 'v1', venuePlace });
    fireEvent.click(await screen.findByRole('link', { name: /La Taberna · San Carlos/ }));
    expect(screen.getByRole('dialog', { name: 'La Taberna' })).toBeVisible();
    const page = await screen.findByRole('link', { name: 'Ver página de la sede' });
    expect(page).toHaveAttribute('href', '/s/v1');
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/100 m norte del parque/);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
  });

  it('si la sede no carga, lo dice en la ventana', async () => {
    vi.mocked(getPublicVenue).mockRejectedValue(new Error('red'));
    open({ venueId: 'v1', venuePlace });
    fireEvent.click(await screen.findByRole('link', { name: /La Taberna/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar esta sede.');
  });

  it('sin el nombre conserva el enlace', async () => {
    open({ venueId: 'v1' });
    expect(await screen.findByRole('link', { name: 'Ver sede' })).toBeVisible();
  });
});

describe('Enlace de Companion en la página pública del torneo', () => {
  const link = 'https://magic.wizards.com/en/products/companion-app?shortCode=';
  const button = () => screen.findByRole('link', { name: 'Abrir en Companion' });

  it('usa el del evento si el torneo no tiene uno propio', async () => {
    open({ companionUrl: '', eventCompanionUrl: link + 'EVENTO1' });
    expect(await button()).toHaveAttribute('href', link + 'EVENTO1');
  });

  it('sin evento la base manda null y la página abre igual', async () => {
    open({ venueId: 'v1', companionUrl: '', eventCompanionUrl: null });
    expect(await screen.findByRole('link', { name: 'Ver sede' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Abrir en Companion' })).toBeNull();
  });

  it('prefiere el propio', async () => {
    open({ companionUrl: link + 'TORNEO1', eventCompanionUrl: link + 'EVENTO1' });
    expect(await button()).toHaveAttribute('href', link + 'TORNEO1');
  });
});

describe('Foto de los ganadores en la página pública del torneo', () => {
  const photo = { name: /foto de los ganadores/ };

  it('sale sobre el podio cuando el torneo terminó', async () => {
    open({ status: 'finalizado', winnersImageUrl: '/ganadores.jpg' });
    expect(await screen.findByRole('link', photo)).toHaveAttribute('href', '/ganadores.jpg');
  });

  it('no sale si no hay foto', async () => {
    open({ status: 'finalizado' });
    await screen.findByRole('heading', { name: 'Clasificación' });
    expect(screen.queryByRole('link', photo)).toBeNull();
  });
});

describe('Volver o cerrar la pestaña', () => {
  afterEach(() => {
    window.opener = null;
  });

  it('en la pestaña que abrió la app, ofrece cerrarla', async () => {
    window.opener = window;
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    open({});
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar pestaña' }));
    expect(close).toHaveBeenCalledOnce();
    expect(screen.queryByRole('link', { name: 'Volver a Inicio' })).toBeNull();
  });

  it('en la pantalla grande abierta aparte, la X también la cierra', async () => {
    window.opener = window;
    open({}, '/t/x?view=screen');
    expect(await screen.findByRole('button', { name: 'Cerrar pestaña' })).toBeVisible();
  });

  it('si se entró por el enlace, sigue el de volver', async () => {
    open({});
    expect(await screen.findByRole('link', { name: 'Volver a Inicio' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cerrar pestaña' })).toBeNull();
  });
});

describe('Compartir desde la página pública', () => {
  it('un solo botón ofrece el enlace y la imagen de la clasificación', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share }));
    try {
      open({}, '/t/x?view=standings');
      const button = await screen.findByRole('button', { name: 'Compartir' });
      expect(screen.getAllByRole('button', { name: /^Compartir/ })).toHaveLength(1);
      fireEvent.click(button);
      fireEvent.click(screen.getByRole('button', { name: 'Enlace del torneo' }));
      expect(share).toHaveBeenCalledWith({
        title: showcaseTournament.name,
        url: expect.stringContaining('/t/' + showcaseTournament.publicSlug),
      });
      fireEvent.click(button);
      fireEvent.click(screen.getByRole('button', { name: 'Imagen de la clasificación' }));
      expect(screen.getByRole('dialog', { name: 'Compartir imagen' })).toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sin resultados comparte el enlace directo, sin preguntar', async () => {
    open({ rounds: [] });
    const button = await screen.findByRole('button', { name: 'Compartir' });
    expect(button).not.toHaveAttribute('aria-expanded');
  });
});

describe('Mesas en la página pública del torneo', () => {
  it('busca a alguien, dice su mesa y la pone primero', async () => {
    open(showcaseBusyTournament);
    const search = await screen.findByRole('searchbox', { name: 'Busca tu mesa por nombre' });
    fireEvent.change(search, { target: { value: 'solis' } });
    expect(screen.getByRole('status')).toHaveTextContent('Elena Solís: mesa 3');
    expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Mesa 3');
    fireEvent.change(search, { target: { value: 'zoe' } });
    expect(screen.getByRole('status')).toHaveTextContent('Nadie con ese nombre');
  });

  it('se pueden ver como lista, y volver a las cartas', async () => {
    open(showcaseBusyTournament);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver mesas como lista' }));
    await waitFor(() => expect(document.querySelector('.pod-summary')).not.toBeNull());
    expect(document.querySelector('.pod-board')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver mesas con cartas' }));
    await waitFor(() => expect(document.querySelector('.pod-board')).not.toBeNull());
  });

  it('la pantalla grande pasa sola a las mesas siguientes, y vuelve a empezar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      open(showcaseBusyTournament, '/t/x?view=screen');
      expect(await screen.findByRole('heading', { name: 'Mesa 1' })).toBeInTheDocument();
      // El reloj del cambio se pone en un efecto: se deja correr antes de adelantar la hora.
      await act(async () => {});
      const tables = () => document.querySelector('.public-screen__tables');
      // Se busca el momento de salida: cargar la página ya gastó parte de los 12 segundos.
      for (let step = 0; step < 130 && !tables()?.classList.contains('is-leaving'); step++)
        act(() => void vi.advanceTimersByTime(100));
      expect(tables()).toHaveClass('is-leaving');
      act(() => void vi.advanceTimersByTime(500));
      expect(screen.getByRole('heading', { name: 'Mesa 5' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Mesa 1' })).toBeNull();
      expect(tables()).not.toHaveClass('is-leaving');
      act(() => void vi.advanceTimersByTime(12_500));
      expect(screen.getByRole('heading', { name: 'Mesa 1' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la pantalla grande muestra cuatro mesas a la vez, y sale a las rondas', async () => {
    open(showcaseBusyTournament, '/t/x?view=screen');
    expect(await screen.findByRole('heading', { name: 'Mesa 4' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Mesa 5' })).toBeNull();
    expect(screen.getByText('Mesas: parte 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Salir de la pantalla grande' })).toHaveAttribute(
      'href',
      expect.stringContaining('view=round'),
    );
  });
});
