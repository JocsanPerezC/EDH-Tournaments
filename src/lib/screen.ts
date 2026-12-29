import { useEffect, useState } from 'react';

/**
 * Pantalla completa del navegador (Android y computadoras; Safari de iPhone no la permite para
 * páginas). Con `portrait` se fija la orientación vertical mientras dura, para que el tablero del
 * contador no gire.
 */
export function useFullscreen({ portrait = false } = {}) {
  const supported = typeof document !== 'undefined' && document.fullscreenEnabled === true;
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const update = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      // Al salir de la pantalla, la app vuelve a su tamaño normal.
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if (!portrait) return;
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (orientation: 'portrait') => Promise<void>;
      };
      await orientation.lock?.('portrait').catch(() => undefined);
    } catch {
      // El navegador puede negarlo; la pantalla sigue igual.
    }
  };
  return { supported, active, toggle };
}

/** Evita que la pantalla se apague mientras la pantalla está abierta. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const request = async () => {
      try {
        if (document.visibilityState === 'visible' && 'wakeLock' in navigator)
          lock = await navigator.wakeLock.request('screen');
      } catch {
        // El navegador puede negarlo (batería baja, sin permiso); todo sigue funcionando.
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}
