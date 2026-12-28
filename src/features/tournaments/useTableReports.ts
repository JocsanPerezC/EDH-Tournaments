import { useCallback, useEffect, useRef, useState } from 'react';
import { loadTableReports, reviewTableReport } from '@/data/tableReportsRepository';
import type { TableReport } from '@/domain/tableReport';

/** Cada cuánto se pregunta si una mesa envió su resultado, mientras la pantalla esté a la vista. */
const EVERY = 20_000;
const NONE: TableReport[] = [];

/** Lo que enviaron las mesas del torneo; `active`, solo con una ronda en juego. */
export function useTableReports(tournamentId: string, active: boolean) {
  const [state, setState] = useState({ tournamentId, reports: NONE });
  // Una respuesta que se pidió antes de revisar una mesa llega vieja: se descarta.
  const version = useRef(0);
  const forget = useCallback(() => {
    version.current++;
  }, []);
  const load = useCallback(async () => {
    const asked = ++version.current;
    const reports = await loadTableReports(tournamentId);
    if (reports && asked === version.current) setState({ tournamentId, reports });
    return reports !== undefined;
  }, [tournamentId]);

  useEffect(() => {
    if (!active) return;
    let available = true;
    // Sin conexión queda lo último que llegó; se vuelve a intentar en la próxima vuelta.
    const check = () => {
      if (available && !document.hidden)
        load().then(
          (exists) => (available = exists),
          () => undefined,
        );
    };
    check();
    const timer = window.setInterval(check, EVERY);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      forget();
    };
  }, [active, load, forget]);

  /** Marca un envío como revisado. Falla si no se pudo guardar. */
  const review = async (report: TableReport, status: 'used' | 'discarded') => {
    forget();
    await reviewTableReport(report, status);
    forget();
    setState((current) => ({
      ...current,
      reports: current.reports.flatMap((item) => {
        if (item.podId !== report.podId || item.reportedAt !== report.reportedAt) return item;
        return status === 'used' ? { ...item, status } : [];
      }),
    }));
  };

  return {
    reports: active && state.tournamentId === tournamentId ? state.reports : NONE,
    review,
  };
}
