import { useCallback, useEffect, useState, type CSSProperties, type RefObject } from 'react';

const GAP = 6;
const MARGIN = 12;
// Si debajo caben menos de esto y arriba hay más sitio, la capa se abre hacia arriba.
const MIN_HEIGHT = 220;

/**
 * Posición de una capa flotante pegada a `anchor`: a su borde derecho o, si está en la
 * mitad izquierda de la pantalla, al izquierdo, para que siempre quepa. La capa va en un portal al
 * body con position: fixed, así ningún contenedor con overflow (como el main de la app) la
 * recorta. `place` la recalcula; se llama al abrir y con cada scroll o cambio de tamaño.
 */
export function useAnchoredLayer(anchor: RefObject<HTMLElement | null>, open: boolean) {
  const [style, setStyle] = useState<CSSProperties>();
  const place = useCallback(() => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom - GAP - MARGIN;
    const above = rect.top - GAP - MARGIN;
    const up = below < MIN_HEIGHT && above > below;
    setStyle({
      position: 'fixed',
      ...(rect.left + rect.right < window.innerWidth
        ? { left: Math.max(MARGIN, rect.left) }
        : { right: Math.max(MARGIN, window.innerWidth - rect.right) }),
      minWidth: rect.width,
      maxHeight: Math.max(120, up ? above : below),
      ...(up ? { bottom: window.innerHeight - rect.top + GAP } : { top: rect.bottom + GAP }),
    });
  }, [anchor]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);
  return { style, place };
}
