import { useEffect, useState } from 'react';
import { getEventState } from '@/data/eventRepository';

type EventState = { ended: boolean; target: number | null };

/** Estado y total de torneos del evento al que pertenece una jornada. */
export function useEventState(eventId?: string): EventState | undefined {
  const [loaded, setLoaded] = useState<{ id: string; state?: EventState }>();
  useEffect(() => {
    if (!eventId) return;
    let live = true;
    void getEventState(eventId)
      .catch(() => undefined)
      .then((state) => {
        if (live) setLoaded({ id: eventId, state });
      });
    return () => {
      live = false;
    };
  }, [eventId]);
  return loaded?.id === eventId ? loaded?.state : undefined;
}
