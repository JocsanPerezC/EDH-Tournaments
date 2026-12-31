import { useEffect, useState } from 'react';
import { findSimilarVenues } from '@/data/venuePermissionRepository';
import type { SimilarVenue, VenueDraft } from '@/domain/venues';

const WAIT = 500;

/** Con dos letras saldría cualquiera; con el punto en el mapa alcanza aunque no haya nombre. */
const canSearch = (draft: VenueDraft) =>
  draft.name.trim().length > 2 || Boolean(draft.isPublic && draft.latitude !== null);

/**
 * Sedes que ya existen y se parecen a la que se está agregando, para no crearla repetida. Solo
 * avisa: si la búsqueda falla o la persona dice que es otra, la sede se crea igual.
 */
export function useSimilarVenues(draft: VenueDraft, enabled: boolean) {
  const [found, setFound] = useState<SimilarVenue[]>([]);
  const [discarded, setDiscarded] = useState<string[]>([]);
  const { name, country, canton, latitude, longitude, isPublic } = draft;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const place = { ...draft, name, country, canton, latitude, longitude, isPublic };
    const timer = window.setTimeout(() => {
      const search = canSearch(place) ? findSimilarVenues(place) : Promise.resolve([]);
      void search.then(
        (items) => live && setFound(items),
        () => undefined,
      );
    }, WAIT);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
    // Los demás datos de la sede no cambian el resultado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, name, country, canton, latitude, longitude, isPublic]);

  const remaining = (items: SimilarVenue[]) => items.filter(({ id }) => !discarded.includes(id));
  const matches = enabled ? remaining(found) : [];
  return {
    matches,
    discard: () => setDiscarded((ids) => [...ids, ...matches.map(({ id }) => id)]),
    /** Busca otra vez al guardar, sin esperar la pausa al escribir. Devuelve si falta responder. */
    check: async () => {
      if (!canSearch(draft)) return false;
      const items = await findSimilarVenues(draft).catch(() => []);
      setFound(items);
      return remaining(items).length > 0;
    },
  };
}
