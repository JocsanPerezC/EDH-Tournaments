import { useState } from 'react';

export type EventLocation = { latitude: number; longitude: number };

// Solo se pide permiso al pulsar el botón. El jugador no comparte su ubicación.
export function useEventLocation() {
  const [state, setState] = useState<'idle' | 'pending' | 'unavailable'>('idle');
  function locate(onLocation: (point: EventLocation) => void) {
    if (!navigator.geolocation) return setState('unavailable');
    setState('pending');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setState('idle');
        onLocation({ latitude: coords.latitude, longitude: coords.longitude });
      },
      () => setState('unavailable'),
      { timeout: 10000, maximumAge: 60000 },
    );
  }
  return { locate, state };
}
