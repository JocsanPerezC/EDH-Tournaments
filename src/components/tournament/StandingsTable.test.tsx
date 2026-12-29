import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { showcaseStandings } from '@/features/showcase/fixtures/tournaments';
import i18n from '@/i18n';

const show = () => {
  const row = showcaseStandings.find((item) => item.player.deck?.commander?.includes(','))!;
  render(
    <MemoryRouter>
      <StandingsTable rows={[row]} tracksKills tracksFirstBlood={false} />
    </MemoryRouter>,
  );
  return row.player.deck!.commander!;
};

describe('Comandante en la clasificación', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  it('separa el título, que en celular se oculta', () => {
    const commander = show();
    const title = document.querySelector('.player-deck-tag__title')!;
    expect(title).toHaveTextContent(commander.slice(commander.indexOf(',')).trim());
    expect(title.parentElement).toHaveTextContent(commander);
  });

  it('el detalle lleva el nombre completo', () => {
    const commander = show();
    fireEvent.click(screen.getByRole('button', { expanded: false, name: /detalle/i }));
    const label = within(document.querySelector('dl')!).getByText('Comandante');
    expect(label.nextElementSibling).toHaveTextContent(commander);
  });
});

describe('Columnas de la clasificación', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(cleanup);

  const labels = {
    kills: 'app.common.kills',
    firstBlood: 'app.common.firstBlood',
    opponents: 'app.tournament.opponentStrength',
    time: 'app.tournament.averageWinTime',
  };
  /** Columnas entre el win rate y las rondas, y los mismos datos en el detalle del celular. */
  const order = (props: Partial<ComponentProps<typeof StandingsTable>>) => {
    render(
      <MemoryRouter>
        <StandingsTable
          rows={[showcaseStandings[0]]}
          tracksKills
          tracksFirstBlood={false}
          {...props}
        />
      </MemoryRouter>,
    );
    fireEvent.click(document.querySelector('.standings-table__toggle button')!);
    const keys = (selector: string) =>
      [...document.querySelectorAll(selector)].flatMap((node) =>
        Object.entries(labels)
          .filter(([, label]) => node.textContent === i18n.t(label))
          .map(([key]) => key),
      );
    const columns = keys('thead th');
    expect(keys('.standings-table__more dt')).toEqual(columns);
    return columns;
  };

  it('sigue el desempate elegido y deja al final lo que solo informa', () => {
    expect(order({ tieBreakers: ['time', 'kills'] })).toEqual(['time', 'kills', 'opponents']);
  });

  it('usa el orden de siempre si el torneo no tiene uno', () => {
    expect(order({})).toEqual(['kills', 'opponents', 'time']);
  });

  it('no muestra lo que no se anota', () => {
    expect(order({ tracksKills: false, tieBreakers: ['kills', 'opponents'] })).toEqual([
      'opponents',
      'time',
    ]);
  });
});
