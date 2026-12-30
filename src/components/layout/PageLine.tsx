import type { ReactNode } from 'react';

/**
 * Franja de arriba con el nombre de lo que está abierto, igual en todas sus secciones. Solo lleva
 * volver (`BackLink`, justo antes), el nombre y los botones: lo demás va debajo, en tarjetas.
 */
export function PageLine({
  title,
  side,
}: {
  /** El nombre, dentro de su `h1`. */
  title: ReactNode;
  /** Botones de la pantalla, a la derecha. */
  side?: ReactNode;
}) {
  return (
    <header className="page-line">
      {title}
      {side && <div className="page-line__side">{side}</div>}
    </header>
  );
}
