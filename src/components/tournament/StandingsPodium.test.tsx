import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { showcaseStandings } from '@/features/showcase/fixtures/tournaments';

afterEach(cleanup);

it('corona al primer puesto solo cuando ya hay ganador', () => {
  const podium = (crowned: boolean) => (
    <MemoryRouter>
      <StandingsPodium rows={showcaseStandings} tracksKills crowned={crowned} />
    </MemoryRouter>
  );
  const { container, rerender } = render(podium(false));
  expect(container.querySelector('.standings-podium__crown')).toBeNull();
  rerender(podium(true));
  const [first, ...others] = screen.getAllByRole('listitem');
  expect(first.querySelector('.standings-podium__crown')).not.toBeNull();
  others.forEach((place) => expect(place.querySelector('.standings-podium__crown')).toBeNull());
});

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

it('sube una sola vez, cuando ya hay ganador', () => {
  const animate = vi.fn();
  Element.prototype.animate = animate;
  const podium = (crowned: boolean) => (
    <MemoryRouter>
      <StandingsPodium
        rows={showcaseStandings}
        tracksKills
        crowned={crowned}
        tournamentId="torneo-podio"
      />
    </MemoryRouter>
  );
  const { rerender, unmount } = render(podium(false));
  expect(animate).not.toHaveBeenCalled();
  rerender(podium(true));
  expect(animate).toHaveBeenCalledTimes(4); // Tres puestos y la corona.
  unmount();
  render(podium(true));
  expect(animate).toHaveBeenCalledTimes(4);
  Reflect.deleteProperty(Element.prototype, 'animate');
});
