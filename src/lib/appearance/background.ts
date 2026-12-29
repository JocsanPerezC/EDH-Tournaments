import { useSyncExternalStore } from 'react';

/**
 * Fondo de la app: el patrón de siempre (`classic`), sin dibujo (`plain`) o el paisaje de una
 * combinación de colores de Magic. Se elige en Configuración → Preferencias y se guarda en este
 * navegador, como el modo oscuro. Lo pinta `AppBackground`.
 */
export const LAND_COLORS = ['W', 'U', 'B', 'R', 'G'] as const;
export type LandColor = (typeof LAND_COLORS)[number];

/** Las 32 combinaciones, siempre en el orden WUBRG; `C` es incoloro. */
export const LANDSCAPES = [
  ...['C', 'W', 'U', 'B', 'R', 'G'],
  ...['WU', 'WB', 'WR', 'WG', 'UB', 'UR', 'UG', 'BR', 'BG', 'RG'],
  ...['WUB', 'WUR', 'WUG', 'WBR', 'WBG', 'WRG', 'UBR', 'UBG', 'URG', 'BRG'],
  ...['WUBR', 'WUBG', 'WURG', 'WBRG', 'UBRG', 'WUBRG'],
];
export type Background = string;

const STORAGE_KEY = 'torneos-tcg.background';
const listeners = new Set<() => void>();
let current: Background | undefined;

export const isLandscape = (background: Background) => LANDSCAPES.includes(background);

/** Suma o quita un color del paisaje; sin ninguno queda el incoloro. */
export function toggleLandColor(landscape: Background, color: LandColor): Background {
  const kept = LAND_COLORS.filter((item) => (item === color) !== landscape.includes(item));
  return kept.join('') || 'C';
}

function read(): Background {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && (saved === 'plain' || isLandscape(saved)) ? saved : 'classic';
  } catch {
    return 'classic';
  }
}

export function backgroundSetting(): Background {
  return (current ??= read());
}

export function setBackgroundSetting(background: Background) {
  current = background;
  try {
    if (background === 'classic') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, background);
  } catch {
    // Sin almacenamiento, la opción dura hasta recargar.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  // Otra pestaña abierta de la app también se entera.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    current = undefined;
    listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export const useBackground = () =>
  useSyncExternalStore(subscribe, backgroundSetting, () => 'classic');
