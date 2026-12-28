import { useCallback, useEffect, useState } from 'react';
import {
  loadPlayerEvents,
  loadPlayerStatistics,
  loadPlayerTournamentResults,
  loadPlayerTournaments,
  loadRecentResults,
  loadPlayerWinMethods,
  loadPlayerWinTimes,
  loadPlayerTableStatistics,
} from '@/data/playerRepository';

/** Lo que falla queda sin valor: cada pestaña muestra lo que sí llegó. */
async function loadAll() {
  const [statistics, results, recent, winTimes, winMethods, events, table, played] =
    await Promise.all([
      loadPlayerStatistics().catch(() => undefined),
      loadPlayerTournamentResults().catch(() => undefined),
      loadRecentResults().catch(() => []),
      loadPlayerWinTimes().catch(() => undefined),
      loadPlayerWinMethods().catch(() => undefined),
      loadPlayerEvents().catch(() => []),
      loadPlayerTableStatistics().catch(() => undefined),
      loadPlayerTournaments().catch(() => []),
    ]);
  // El mazo de cada torneo viene con las inscripciones, no con los resultados.
  const history = results?.map((entry) => ({
    ...entry,
    deck: played.find(({ id }) => id === entry.id)?.deck,
  }));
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
