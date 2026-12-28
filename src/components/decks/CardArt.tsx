import { useState } from 'react';
import colorless from 'mana-font/svg/c.svg';
import { nameInitial } from '@/lib/utils';

/** Arte de un comandante; sin imagen, o si Scryfall no responde, un reverso propio. */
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
  if (image && image !== failed)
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
      {owner ? <b>{nameInitial(owner)}</b> : <i style={{ maskImage: `url("${colorless}")` }} />}
    </span>
  );
}
