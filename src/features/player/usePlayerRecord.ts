import { useCallback, useEffect, useState } from 'react';
import {
  loadPlayerEvents,
  loadPlayerStatistics,
  loadPlayerTournamentResults,
  loadRecentResults,
  loadPlayerWinMethods,
  loadPlayerWinTimes,
  loadPlayerTableStatistics,
} from '@/data/playerRepository';

/** Lo que falla queda sin valor: cada pestaña muestra lo que sí llegó. */
async function loadAll() {
  const [statistics, history, recent, winTimes, winMethods, events, table] = await Promise.all([
    loadPlayerStatistics().catch(() => undefined),
    loadPlayerTournamentResults().catch(() => undefined),
    loadRecentResults().catch(() => []),
    loadPlayerWinTimes().catch(() => undefined),
    loadPlayerWinMethods().catch(() => undefined),
    loadPlayerEvents().catch(() => []),
    loadPlayerTableStatistics().catch(() => undefined),
  ]);
  return { statistics, history, recent, winTimes, winMethods, events, table };
}

export type PlayerRecord = Awaited<ReturnType<typeof loadAll>>;

/** Estadísticas e historial propios, con todos los torneos y eventos, también los privados. */
export function usePlayerRecord() {
  const [record, setRecord] = useState<PlayerRecord>();
  const load = useCallback(() => {
    let active = true;
    void loadAll().then((data) => {
      if (active) setRecord(data);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => load(), [load]);
  const retry = () => {
    setRecord(undefined);
    load();
  };
  return { record, retry };
}
