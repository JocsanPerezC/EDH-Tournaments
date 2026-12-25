import { describeBrowser, isNoise } from '@/lib/errors/failures';
import { loadSupabase, onRequestFailure } from '@/lib/supabase/client';

export type ErrorKind = 'render' | 'script' | 'request';

/** Máximo de avisos distintos por visita: una pantalla rota no debe inundar la base. */
const MAX_REPORTS = 20;
const reported = new Set<string>();

// Los fallos de desarrollo no se mezclan con los de producción.
const enabled = () =>
  import.meta.env.PROD && !['localhost', '127.0.0.1'].includes(window.location.hostname);

/**
 * Avisa un fallo inesperado para verlo en Administración → Errores. Nunca falla ni se espera: si
 * el aviso no sale (sin conexión, sin la migración 20270102120000), la app sigue igual.
 */
export function reportError(kind: ErrorKind, message: string, stack = '') {
  if (!enabled()) return;
  const route = window.location.pathname;
  const key = `${kind}|${route}|${message}`;
  if (reported.has(key) || reported.size >= MAX_REPORTS) return;
  reported.add(key);
  void loadSupabase()
    .then((db) =>
      db?.rpc('report_app_error', {
        p_kind: kind,
        p_message: message,
        p_stack: stack,
        p_route: route,
        p_version: import.meta.env.VITE_APP_VERSION,
        p_browser: describeBrowser(navigator.userAgent),
      }),
    )
    .catch(() => undefined);
}

/** Escucha los fallos que nadie atrapó y las respuestas inesperadas de Supabase. */
export function watchErrors() {
  const onScriptError = (error: unknown) => {
    if (!isNoise(error)) reportError('script', (error as Error).message, (error as Error).stack);
  };
  window.addEventListener('error', (event) => onScriptError(event.error));
  window.addEventListener('unhandledrejection', (event) => onScriptError(event.reason));
  onRequestFailure(({ message }) => reportError('request', message));
}
