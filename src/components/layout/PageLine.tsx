import type { ReactNode } from 'react';

/**
 * Franja de arriba con el nombre de lo que está abierto, igual en todas sus secciones. Solo lleva
 * volver (`BackLink`, justo antes), el nombre, los botones y, en un torneo o evento propio, sus
 * secciones: lo demás va debajo, en tarjetas.
 */
export function PageLine({
  title,
  side,
  tabs,
}: {
  /** El nombre, dentro de su `h1`. */
  title: ReactNode;
  /** Botones de la pantalla, a la derecha. */
  side?: ReactNode;
  /** Las secciones (`SectionTabs`): a la derecha en computadora y debajo en celular. */
  tabs?: ReactNode;
}) {
  const line = (
    <>
      {title}
      {side && <div className="page-line__side">{side}</div>}
    </>
  );
  return tabs ? (
    <header className="page-line has-tabs">
      <div className="page-line__row">{line}</div>
      {tabs}
    </header>
  ) : (
    <header className="page-line">{line}</header>
  );
}
