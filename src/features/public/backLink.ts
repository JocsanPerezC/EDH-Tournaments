/** Páginas con enlaces a un torneo y cómo se llama volver a cada una. */
const places: [path: RegExp, label: string][] = [
  [/^\/s\//, 'app.public.backToVenue'],
  [/^\/(e|eventos)\//, 'app.public.backToEvent'],
  [/^\/eventos/, 'app.public.backToExplore'],
  [/^\/perfil/, 'app.public.backToHistory'],
  [/^\/u\//, 'app.public.backToProfile'],
  [/^\/estadisticas/, 'app.public.backToStatistics'],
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
    if (signedIn) return { to: '/dashboard', label: 'app.public.back' };
  }
  if (playedAndFinished) return { to: '/perfil?view=history', label: 'app.public.backToHistory' };
  return signedIn
    ? { to: '/dashboard', label: 'app.public.back' }
    : { to: '/', label: 'app.public.goHome' };
}
