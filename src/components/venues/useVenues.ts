import { useEffect, useState } from 'react';
import { loadSharedVenues } from '@/data/venuePermissionRepository';
import { listVenues } from '@/data/venueRepository';
import type { Venue } from '@/domain/venues';

/** Las sedes propias y las que otra cuenta dejó usar (con `ownerName`). */
export function useVenues(ownerId?: string) {
  const [venues, setVenues] = useState<Venue[] | null>();
  const [canPublish, setCanPublish] = useState(false);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    // Si una falla, se ofrece reintentar: con la lista a medias, un formulario perdería su sede.
    void Promise.all([listVenues(ownerId), loadSharedVenues(ownerId)]).then(
      ([own, shared]) => {
        if (live) {
          setCanPublish(own.canPublish);
          setVenues(
            own.venues && [...own.venues, ...shared.filter((venue) => venue.status === 'accepted')],
          );
        }
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [version, ownerId]);

  function retry() {
    setFailed(false);
    setVersion((v) => v + 1);
  }
  function update(venue: Venue) {
    setVenues((items) =>
      [...(items ?? []).filter((v) => v.id !== venue.id), venue].sort(
        (a, b) =>
          Number(Boolean(a.ownerName)) - Number(Boolean(b.ownerName)) ||
          a.name.localeCompare(b.name),
      ),
    );
  }
  function remove(id: string) {
    setVenues((items) => items?.filter((v) => v.id !== id));
  }
  return { venues, canPublish, failed, retry, update, remove };
}
