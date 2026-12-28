import { useState } from 'react';
import colorless from 'mana-font/svg/c.svg';

/** Arte de un comandante; sin imagen, o si Scryfall no responde, un reverso propio. */
export function CardArt({
  image,
  alt = '',
  eager,
}: {
  image?: string;
  alt?: string;
  /** Para la imagen principal: se pide enseguida, sin esperar a que esté a la vista. */
  eager?: boolean;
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
      <i style={{ maskImage: `url("${colorless}")` }} />
    </span>
  );
}
