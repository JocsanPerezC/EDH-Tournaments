import { useEffect, useState } from 'react';
import { listEventNames } from '@/data/eventRepository';
import type { Tournament } from '@/domain/types';

/** Nombre de cada evento propio. Solo se piden si algún torneo pertenece a uno. */
export function useEventNames(tournaments: Tournament[]) {
  const [names, setNames] = useState<Map<string, string>>();
  const needed = tournaments.some((item) => item.eventId);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    // Si falla, la pantalla solo pierde ese dato.
    void listEventNames()
      .then((loaded) => live && setNames(loaded))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [needed]);
  return names;
}
