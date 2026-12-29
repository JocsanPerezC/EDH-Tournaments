import { useState } from 'react';
import { CardBack } from '@/components/decks/CardBack';
import { nameInitial } from '@/lib/utils';

/** Arte de un comandante; sin imagen (o si no carga), el reverso de la app. */
export function CardArt({
  image,
  alt = '',
  eager,
  owner,
}: {
  image?: string;
  alt?: string;
  /** Para la imagen principal: se pide enseguida, sin esperar a que esté a la vista. */
  eager?: boolean;
  /** De quién es la carta: su inicial identifica el reverso cuando hay varias juntas. */
  owner?: string;
}) {
  const [failed, setFailed] = useState<string>();
  if (image && failed !== image)
    return (
      <img
        className="card-art"
        src={image}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(image)}
      />
    );
  return (
    <span className="card-art card-art--back" aria-hidden="true">
      <CardBack />
      {owner && <b>{nameInitial(owner)}</b>}
    </span>
  );
}
