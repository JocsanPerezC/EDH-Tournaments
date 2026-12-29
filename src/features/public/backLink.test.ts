import { describe, expect, it } from 'vitest';
import { backLink } from '@/features/public/backLink';

const player = { signedIn: true, playedAndFinished: true };
const visitor = { signedIn: false, playedAndFinished: false };

describe('Volver desde la página de un torneo', () => {
  it.each([
    ['/s/sede-1', 'app.public.venue'],
    ['/e/evento-1?view=results', 'app.public.event'],
    ['/eventos/evento-1', 'app.public.event'],
    ['/eventos?tab=tournaments', 'app.events.explore'],
    ['/perfil?view=history', 'app.shell.history'],
    ['/u/Luna', 'app.shell.profile'],
    ['/perfil', 'app.shell.profile'],
    ['/perfil?q=liga&view=history', 'app.shell.history'],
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
