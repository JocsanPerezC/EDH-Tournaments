import { useCallback, useEffect, useState } from 'react';
import { loadPlayerCard, type PlayerCardData } from '@/data/friendsRepository';

/** Ficha de un jugador. `card` es `null` si ya no existe; al recargar queda la anterior a la vista. */
export function usePlayerCard(nickname: string) {
  const [card, setCard] = useState<PlayerCardData | null>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    void loadPlayerCard(nickname)
      .then((data) => {
        if (!active) return;
        setCard(data ?? null);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [nickname, version]);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  return { card, failed, reload };
}
