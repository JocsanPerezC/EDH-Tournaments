import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { isLandscape, useBackground } from '@/lib/appearance/background';
import { useAuth } from '@/state/AuthContext';

// El dibujo solo se descarga si alguien eligió un paisaje.
const LandscapeArt = lazy(async () => {
  const { LandscapeArt: art } = await import('@/components/landscape/LandscapeArt');
  return { default: art };
});

/** Pantallas de la app. La portada, el acceso, la prueba y la vista pública guardan su fondo. */
const APP_PATHS =
  /^\/(dashboard|tournaments|eventos|estadisticas|amigos|contador|sedes|admin|perfil|mis-datos|unirse|configuracion|e|s|u)(\/|$)/;

/** Fondo elegido en Preferencias, fijo detrás de la app; con el clásico basta el de `body`. */
export function AppBackground() {
  const background = useBackground();
  const { pathname } = useLocation();
  const { configured, loading, user } = useAuth();
  if (background === 'classic' || !APP_PATHS.test(pathname)) return null;
  if (configured && !loading && !user) return null;
  if (!isLandscape(background)) return <div aria-hidden className="app-background" />;
  return (
    <Suspense fallback={null}>
      <LandscapeArt landscape={background} className="app-background" />
    </Suspense>
  );
}
