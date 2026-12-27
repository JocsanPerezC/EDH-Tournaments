import { describe, expect, it } from 'vitest';
import { backLink } from '@/features/public/backLink';

const player = { signedIn: true, playedAndFinished: true };
const visitor = { signedIn: false, playedAndFinished: false };

describe('Volver desde la página de un torneo', () => {
  it.each([
    ['/s/sede-1', 'app.public.backToVenue'],
    ['/e/evento-1?view=results', 'app.public.backToEvent'],
    ['/eventos/evento-1', 'app.public.backToEvent'],
    ['/eventos?tab=tournaments', 'app.public.backToExplore'],
    ['/perfil?view=history', 'app.public.backToHistory'],
    ['/u/Luna', 'app.public.backToProfile'],
    ['/estadisticas', 'app.public.backToStatistics'],
  ])('regresa a %s, aunque haya jugado el torneo', (from, label) => {
    expect(backLink({ from }, player)).toEqual({ to: from, label });
    expect(backLink({ from }, visitor)).toEqual({ to: from, label });
  });

  it('desde el panel regresa al panel', () => {
    expect(backLink({ from: '/dashboard' }, player).to).toBe('/dashboard');
  });

  it('si se entró directo, depende de quién mira', () => {
    expect(backLink(null, player).to).toBe('/perfil?view=history');
    expect(backLink(null, { signedIn: true, playedAndFinished: false }).to).toBe('/dashboard');
    expect(backLink(null, visitor).to).toBe('/');
  });
});
