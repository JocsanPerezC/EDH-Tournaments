/** Páginas con enlaces a un torneo y cómo se llama cada una. */
const places: [path: RegExp, label: string][] = [
  [/^\/s\//, 'app.public.venue'],
  [/^\/(e|eventos)\//, 'app.public.event'],
  [/^\/eventos/, 'app.events.explore'],
  [/^\/perfil\?(.*&)?view=history/, 'app.shell.history'],
  [/^\/perfil/, 'app.shell.profile'],
  [/^\/u\//, 'app.shell.profile'],
];

type Viewer = { signedIn: boolean; playedAndFinished: boolean };

/**
 * A dónde vuelve la página de un torneo: a donde se abrió (`PublicTournamentLink` lo guarda en el
 * estado de la navegación) o, si se entró directo por el enlace, al historial, al panel o a la portada.
 */
export function backLink(state: unknown, { signedIn, playedAndFinished }: Viewer) {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from === 'string') {
    const label = places.find(([path]) => path.test(from))?.[1];
    if (label) return { to: from, label };
    if (signedIn) return { to: '/dashboard', label: 'app.shell.home' };
  }
  if (playedAndFinished) return { to: '/perfil?view=history', label: 'app.shell.history' };
  return { to: signedIn ? '/dashboard' : '/', label: 'app.shell.home' };
}
