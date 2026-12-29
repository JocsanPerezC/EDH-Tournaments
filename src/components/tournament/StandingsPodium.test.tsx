import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { showcaseStandings } from '@/features/showcase/fixtures/tournaments';

afterEach(cleanup);

it('lee los puestos en orden aunque el ganador se vea al centro', () => {
  render(
    <MemoryRouter>
      <StandingsPodium rows={showcaseStandings} tracksKills />
    </MemoryRouter>,
  );
  const places = screen.getAllByRole('listitem');
  expect(places).toHaveLength(3);
  places.forEach((place, index) => {
    const { rank, player } = showcaseStandings[index];
    expect(place).toHaveTextContent(player.name);
    expect(place.querySelector('.standings-podium__rank')).toHaveTextContent(String(rank));
  });
});
