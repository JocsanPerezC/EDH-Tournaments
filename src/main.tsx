import { createRoot } from 'react-dom/client';
// Fredoka alojada en la app (antes Google Fonts): sin bloquear el primer dibujo ni depender de otro dominio.
import '@fontsource-variable/fredoka';
import '@/index.css';
import '@/i18n';
import App from '@/app/App';
import { loadingInBackground, reloadForStaleChunk } from '@/lib/chunkReload';
import { watchErrors } from '@/lib/errors/report';
import { applyMotionSetting } from '@/lib/appearance/motion';
import { watchTaps } from '@/lib/appearance/screenMotion';

// "Reducir animaciones" de Ajustes, antes del primer dibujo.
applyMotionSetting();
watchTaps();

watchErrors();

// Fallos al precargar dependencias de un chunk (ver también lazyNamed en AppRouter).
window.addEventListener('vite:preloadError', (event) => {
  if (!loadingInBackground() && reloadForStaleChunk()) event.preventDefault();
});

const root = document.getElementById('root')!;
const start = () => createRoot(root).render(<App />);
// Las portadas traen su texto en el HTML (scripts/paginas-publicas.ts): se queda a la vista hasta
// que el landing está descargado, en lugar de dejar la pantalla en blanco.
if (root.querySelector('.static-home'))
  void import('@/features/landing/LandingPage').then(start, start);
else start();
