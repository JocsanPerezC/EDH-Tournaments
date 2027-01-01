import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerTournamentResult } from '@/data/playerRepository';
import type { PlayerEvent } from '@/domain/eventStandings';
import { PlayerHistoryLists } from '@/features/player/components/PlayerHistory';
import { ProfileDecks } from '@/features/player/components/PlayerProfile';
import { showcasePlayerEvents, showcasePublicProfile } from '@/features/showcase/fixtures/players';
import i18n from '@/i18n';

const tournament = (name: string, changes: Partial<PlayerTournamentResult>) => ({
  ...showcasePublicProfile.history[0],
  id: name,
  name,
  format: 'Commander',
  isFinal: true,
  position: 1,
  ...changes,
});
const history = [
  tournament('Copa Única', {}),
  tournament('Noche de mesas', { position: 3, format: 'cEDH' }),
  tournament('Torneo de hoy', { isFinal: false }),
];
const event: PlayerEvent = {
  ...showcasePlayerEvents[0],
  id: 'e1',
  name: 'Temporada',
  ended: false,
};

const open = (path = '/', events: PlayerEvent[] = [event], items = history) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <PlayerHistoryLists history={items} events={events} />
    </MemoryRouter>,
  );
const names = () =>
  screen
    .queryAllByRole('link')
    .map((link) => link.querySelector('.player-history__name strong')!.textContent);
const choose = (option: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
  fireEvent.click(screen.getByRole('radio', { name: option }));
  fireEvent.click(screen.getByRole('button', { name: /^Ver \d+ resultados?$/ })); // Cierra la ventana.
};

describe('Buscar en el historial y en los mazos', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  it('busca por nombre sin importar los acentos, y deja limpiar si no hay nada', () => {
    open();
    expect(names()).toEqual(['Temporada', 'Copa Única', 'Noche de mesas', 'Torneo de hoy']);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'unica' } });
    expect(names()).toEqual(['Copa Única']);
    expect(screen.getByText('1 de 4')).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'xyz' } });
    expect(names()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(names()).toHaveLength(4);
  });

  it('filtra por estado, puesto y tipo; un puesto provisional no cuenta', () => {
    open();
    choose(/^Primer lugar/);
    expect(names()).toEqual(['Copa Única']);
    choose(/^Del primero al tercero/);
    expect(names()).toEqual(['Copa Única', 'Noche de mesas']);
    choose(/^Cualquier puesto/);
    choose(/^En juego/);
    expect(names()).toEqual(['Temporada', 'Torneo de hoy']);
    choose(/^Eventos/);
    expect(names()).toEqual(['Temporada']);
  });

  it('lee los filtros de la dirección e ignora los desconocidos', () => {
    open('/?formato=cedh&estado=otro');
    expect(names()).toEqual(['Noche de mesas']);
  });

  it('con un solo torneo no muestra el buscador', () => {
    open('/', [], history.slice(0, 1));
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('busca mazos por comandante y los filtra por color', () => {
    const deck = (name: string, commander: string | undefined, colors: string) => ({
      name,
      commander,
      colors,
      url: 'https://moxfield.com/decks/a',
    });
    const decks = [
      deck('Goblins', 'Krenko, Mob Boss', 'R'),
      deck('Contadores', "Atraxa, Praetors' Voice", 'WUBG'),
      deck('Eldrazi', 'Kozilek, Butcher of Truth', ''),
      deck('Sin terminar', undefined, ''),
    ];
    render(
      <MemoryRouter>
        <ProfileDecks profile={{ ...showcasePublicProfile, decks }} />
      </MemoryRouter>,
    );
    const titles = () => screen.queryAllByRole('heading').map((title) => title.textContent);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'krenko' } });
    expect(titles()).toEqual(['Goblins']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    choose(/^Azul/);
    expect(titles()).toEqual(['Contadores']);
    choose(/^Incoloro/);
    expect(titles()).toEqual(['Eldrazi']);
  });
});
