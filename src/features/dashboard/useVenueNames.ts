import { useEffect, useState } from 'react';
import { loadSharedVenues } from '@/data/venuePermissionRepository';
import { listVenueNames } from '@/data/venueRepository';
import type { Tournament } from '@/domain/types';

/** Nombre de la sede de cada torneo propio: la suya o la de su evento. */
export function useVenueNames(tournaments: Tournament[]) {
  const [names, setNames] = useState<Map<string, string>>();
  const needed = tournaments.some((item) => item.venueId || item.eventId);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    // Si falla, la pantalla solo pierde ese dato.
    void loadSharedVenues()
      .catch(() => [])
      .then(listVenueNames)
      .then((loaded) => live && setNames(loaded))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [needed]);
  return (tournament: Tournament) => names?.get(tournament.eventId ?? tournament.venueId ?? '');
}
