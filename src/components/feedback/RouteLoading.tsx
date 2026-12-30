import { ShuffleLoader } from '@/components/feedback/ShuffleLoader';

/**
 * Mientras se descarga el código de una pantalla. El CSS lo muestra recién a los 300 ms:
 * con buena conexión no llega a verse y no parpadea.
 */
export function RouteLoading() {
  return (
    <div className="app-route-loading">
      <ShuffleLoader />
    </div>
  );
}
