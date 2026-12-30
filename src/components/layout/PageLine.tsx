import type { ReactNode } from 'react';

/**
 * Línea con el nombre de lo que está abierto (torneo o evento), igual en todas sus secciones. Va
 * en una franja pegada arriba de la pantalla; si la sección trae su propia zona (`.page-zone`),
 * sigue justo debajo.
 */
export function PageLine({
  image,
  title,
  children,
  side,
  className = '',
}: {
  image?: ReactNode;
  /** El nombre, dentro de su `h1`. */
  title: ReactNode;
  /** Solo donde no hay flecha de volver (la prueba): con ella, nada va debajo del nombre. */
  children?: ReactNode;
  /** Estado o acciones, a la derecha. */
  side?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`page-line ${className}`}>
      {image}
      <div className="page-line__text">
        {title}
        {children}
      </div>
      {side && <div className="page-line__side">{side}</div>}
    </header>
  );
}
