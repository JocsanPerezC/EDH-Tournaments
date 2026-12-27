import { useEffect, useState } from 'react';
import { listVenues } from '@/data/venueRepository';
import type { Venue } from '@/domain/venues';

export function useVenues(ownerId?: string) {
  const [venues, setVenues] = useState<Venue[] | null>();
  const [canPublish, setCanPublish] = useState(false);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    void listVenues(ownerId).then(
      (items) => {
        if (live) {
          setCanPublish(items.canPublish);
          setVenues(items.venues);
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
      [...(items ?? []).filter((v) => v.id !== venue.id), venue].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    );
  }
  function remove(id: string) {
    setVenues((items) => items?.filter((v) => v.id !== id));
  }
  return { venues, canPublish, failed, retry, update, remove };
}
