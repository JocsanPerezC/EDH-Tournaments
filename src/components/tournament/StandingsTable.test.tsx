import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
