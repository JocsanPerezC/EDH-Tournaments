import type { ReactNode } from 'react';

/**
 * Presentación de un torneo o una sede: la foto con sus datos. Va justo debajo de `PageLine`, que
 * lleva el nombre, dentro de la misma franja.
 */
export function PageCover({
  image,
  children,
  more,
}: {
  image?: ReactNode;
  /** Lo que completa el nombre (formato y estado, dirección): siempre junto a la foto. */
  children?: ReactNode;
  /** Etiquetas, enlaces y avisos: en celular bajan a todo el ancho. */
  more?: ReactNode;
}) {
  return (
    <div className="page-zone page-cover">
      {image}
      <div className="page-cover__text">{children}</div>
      <div className="page-cover__more">{more}</div>
    </div>
  );
}

/** La foto de la presentación, chica; al tocarla se abre completa. */
export function PageCoverImage({ src, alt }: { src: string; alt: string }) {
  return (
    <a className="page-cover__image" href={src} target="_blank" rel="noreferrer">
      <img src={src} alt={alt} />
    </a>
  );
}
