import { useEffect, useState } from 'react';
import { loadCommanderArt } from '@/lib/decks/scryfall';

/** Arte de cada comandante por nombre; `undefined` mientras se busca. */
export function useCommanderArt(names: string[]) {
  const [images, setImages] = useState<Record<string, string>>();
  const key = [...new Set(names)].sort().join('\n');
  useEffect(() => {
    if (!key) return;
    let active = true;
    void loadCommanderArt(key.split('\n')).then((found) => {
      if (active) setImages(found);
    });
    return () => {
      active = false;
    };
  }, [key]);
  return images;
}
