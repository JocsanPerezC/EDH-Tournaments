import { useCallback, useEffect, useState, type CSSProperties, type RefObject } from 'react';

const GAP = 6;
const MARGIN = 12;
// Centrada sale de un botón redondo que sobresale de la barra: necesita más aire.
const CENTERED_GAP = 24;
// Si debajo caben menos de esto y arriba hay más sitio, la capa se abre hacia arriba.
const MIN_HEIGHT = 220;
// La capa más ancha (el panel «Filtros», 17rem). En un celular, desde un botón cerca del centro no
// cabe hacia ningún lado: se corre lo necesario.
const MAX_WIDTH = 272;

/**
 * Posición de una capa flotante pegada a `anchor`: a su borde derecho o, si está en la
 * mitad izquierda de la pantalla, al izquierdo, para que siempre quepa. La capa va en un portal al
 * body con position: fixed, así ningún contenedor con overflow (como el main de la app) la
 * recorta. Con `centered` se centra en el ancla. `place` la recalcula; se llama al abrir y con cada scroll o cambio de tamaño.
 */
export function useAnchoredLayer(
  anchor: RefObject<HTMLElement | null>,
  open: boolean,
  centered = false,
) {
  const [style, setStyle] = useState<CSSProperties>();
  const place = useCallback(() => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const gap = centered ? CENTERED_GAP : GAP;
    const below = window.innerHeight - rect.bottom - gap - MARGIN;
    const above = rect.top - gap - MARGIN;
    const furthest = window.innerWidth - MAX_WIDTH - MARGIN;
    const offset = (edge: number) => Math.max(MARGIN, Math.min(edge, furthest));
    const up = below < MIN_HEIGHT && above > below;
    setStyle({
      position: 'fixed',
      ...(centered
        ? { left: (rect.left + rect.right) / 2, translate: '-50%' }
        : rect.left + rect.right < window.innerWidth
          ? { left: offset(rect.left) }
          : { right: offset(window.innerWidth - rect.right) }),
      minWidth: rect.width,
      maxHeight: Math.max(120, up ? above : below),
      ...(up ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
    });
  }, [anchor, centered]);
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
