import { useEffect, useState } from 'react';
import { loadArtists } from '@/lib/decks/scryfall';

/** Artista de cada imagen de Scryfall: su arte se muestra siempre con el nombre de quien lo hizo. */
export function useArtists(images: (string | undefined)[]) {
  const [artists, setArtists] = useState<Record<string, string>>({});
  const key = [...new Set(images.filter(Boolean))].sort().join('\n');
  useEffect(() => {
    if (!key) return;
    let active = true;
    void loadArtists(key.split('\n')).then((found) => {
      if (active) setArtists(found);
    });
    return () => {
      active = false;
    };
  }, [key]);
  return artists;
}
