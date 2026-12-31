import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { errorMessage } from '@/lib/errorMessage';
import { standings } from '@/domain/scoring';
import { type Tournament } from '@/domain/types';
import { supabaseConfigured } from '@/lib/supabase/client';
import { loadDemoTournaments, saveDemoTournaments } from '@/state/demoTournaments';
import { playerActions } from '@/state/playerActions';
import { roundActions } from '@/state/roundActions';
import { tournamentActions } from '@/state/tournamentActions';
import type { PodSaveState, TournamentStore } from '@/state/tournamentStore';
import { syncDemoEvents } from '@/data/demoEvents';
import { useAuth } from '@/state/AuthContext';
import i18n from '@/i18n';
import {
  loadAllTournaments,
  loadOwnerTournaments,
  persistPod,
  persistRound,
  persistTournamentSnapshot,
} from '@/data/tournamentRepository';
import { podSaveError, preparePodForSave } from '@/domain/podSave';

const Context = createContext<TournamentStore | null>(null);
/** Expuesto para providers de prueba y del muestrario; la app usa TournamentProvider. */
export const TournamentContext = Context;
const copy = <T,>(item: T): T => structuredClone(item);

export function TournamentProvider({ children }: { children: ReactNode }) {
  const { user, isSuperAdmin } = useAuth();
  const remote = Boolean(supabaseConfigured);
  const [tournaments, setTournamentsState] = useState<Tournament[]>(() => {
    if (remote) return [];
    const initial = loadDemoTournaments();
    try {
      return syncDemoEvents(initial);
    } catch {
      return initial;
    }
  });
  // Copia síncrona del estado: cada cambio se calcula sobre la última versión (aunque React todavía
  // no haya vuelto a dibujar), así las respuestas no llegan vacías y los guardados en Supabase se
  // lanzan una sola vez, fuera de la actualización de React.
  const latest = useRef(tournaments);
  const setTournaments = (change: (items: Tournament[]) => Tournament[]) => {
    latest.current = change(latest.current);
    setTournamentsState(latest.current);
  };
  // Con Supabase, los torneos nuevos son de la cuenta abierta.
  const ownerId = supabaseConfigured ? user?.id : undefined;
  const [ready, setReady] = useState(!remote);
  const [remoteError, setRemoteError] = useState<string>();
  const writeQueue = useRef(Promise.resolve());
  const pendingWrites = useRef(0);
  const [podStatus, setPodStatus] = useState<Record<string, PodSaveState>>({});
  // Mesas cuyo último envío falló: al reintentarlas con éxito se quita el aviso de error.
  const failedPods = useRef(new Set<string>());
  const refresh = async (userId?: string, includeAll = false, showLoading = true) => {
    if (!supabaseConfigured || !userId) {
      setTournaments(() => []);
      setReady(true);
      return;
    }
    try {
      if (showLoading) setReady(false);
      const loaded = await (includeAll ? loadAllTournaments() : loadOwnerTournaments(userId));
      setTournaments(() => loaded);
      setRemoteError(undefined);
    } catch (error) {
      setRemoteError(
        error instanceof Error ? error.message : i18n.t('app.tournament.errors.loadFailed'),
      );
    } finally {
      if (showLoading) setReady(true);
    }
  };
  // Modo demo (sin Supabase): cada cambio se guarda en el navegador para sobrevivir a recargas.
  useEffect(() => {
    if (supabaseConfigured) return;
    saveDemoTournaments(tournaments);
  }, [tournaments]);
  // Con Supabase: se recargan los torneos cuando cambia la cuenta o su rol.
  useEffect(() => {
    if (!supabaseConfigured) return;
    // oxlint-disable-next-line react/set-state-in-effect -- carga asíncrona: el estado cambia al llegar la respuesta.
    void refresh(user?.id, isSuperAdmin);
  }, [user?.id, isSuperAdmin]);
  const run = (work: () => Promise<void>) => {
    if (!supabaseConfigured) return;
    pendingWrites.current++;
    writeQueue.current = writeQueue.current
      .then(work)
      .catch((error) =>
        setRemoteError(errorMessage(error, i18n.t('app.tournament.errors.saveFailed'))),
      )
      .finally(() => {
        pendingWrites.current--;
      });
  };
  const mutate = (
    id: string,
    change: (t: Tournament) => void,
    remoteWork?: (t: Tournament) => Promise<void>,
  ) => {
    let changed: Tournament | undefined;
    setTournaments((items) =>
      items.map((item) => {
        if (item.id !== id) return item;
        changed = copy(item);
        change(changed);
        return changed;
      }),
    );
    const next = changed;
    if (next) run(() => (remoteWork ? remoteWork(next) : persistTournamentSnapshot(next)));
  };
  // Las respuestas (errores, jugadores agregados) se deciden con `latest`, el estado al momento de
  // la llamada.
  const value = useMemo<TournamentStore>(() => {
    const actions = { current: () => latest.current, setTournaments, mutate, run, setRemoteError };
    return {
      tournaments,
      ready,
      remoteError,
      async refreshTournaments() {
        if (!supabaseConfigured) {
          setTournaments((items) => syncDemoEvents(items));
          return;
        }
        await writeQueue.current;
        await refresh(ownerId, isSuperAdmin, false);
      },
      /* oxlint-disable react/refs -- las acciones leen los refs al llamarse, nunca al dibujar. */
      ...tournamentActions(actions, ownerId),
      ...playerActions(actions),
      ...roundActions(actions, {
        reload: () => refresh(ownerId, isSuperAdmin),
        isSaving: () => pendingWrites.current > 0,
      }),
      /* oxlint-enable react/refs */
      savePod(id, roundId, podId, pod) {
        const current = latest.current.find((item) => item.id === id);
        const round = current?.rounds.find((item) => item.id === roundId);
        if (!current || !round?.pods.some((item) => item.id === podId))
          return i18n.t('app.messages.completeResults');
        const reason = podSaveError(current, pod);
        if (reason) return i18n.t(`app.messages.${reason}`);
        const prepared = preparePodForSave(current, pod);
        // En mesas libres, guardar el resultado termina la mesa: quienes jugaron quedan libres.
        const finished =
          current.freeTables && round.status === 'activa'
            ? { ...round, status: 'completada' as const, endedAt: prepared.finishedAt }
            : undefined;
        const finishTable = () =>
          setTournaments((items) =>
            items.map((item) =>
              item.id === id
                ? {
                    ...item,
                    rounds: item.rounds.map((r) =>
                      r.id === roundId
                        ? { ...r, status: finished!.status, endedAt: finished!.endedAt }
                        : r,
                    ),
                  }
                : item,
            ),
          );
        if (finished && !supabaseConfigured) finishTable();
        setTournaments((items) =>
          items.map((item) => {
            if (item.id !== id) return item;
            const next = copy(item);
            const target = next.rounds.find((r) => r.id === roundId);
            const index = target?.pods.findIndex((p) => p.id === podId) ?? -1;
            if (target && index >= 0) target.pods[index] = prepared;
            return next;
          }),
        );
        // El envío se sigue mesa por mesa: la mesa dice "guardando" hasta que Supabase confirma.
        if (supabaseConfigured) {
          setPodStatus((status) => ({ ...status, [podId]: 'saving' }));
          run(async () => {
            try {
              await persistPod(prepared, current.tracksWinMethod !== undefined);
              if (finished) {
                await persistRound(finished);
                finishTable();
              }
            } catch (error) {
              failedPods.current.add(podId);
              setPodStatus((status) => ({ ...status, [podId]: 'failed' }));
              throw error;
            }
            if (failedPods.current.delete(podId) && !failedPods.current.size)
              setRemoteError(undefined);
            setPodStatus(({ [podId]: _saved, ...rest }) => rest);
          });
        }
        if (current.freeTables)
          return i18n.t(`app.freeTables.${finished ? 'resultSaved' : 'resultCorrected'}`, {
            table: pod.number,
          });
        return i18n.t('app.tournament.resultSaved', { round: round.number, table: pod.number });
      },
      podSaveState(podId) {
        return podStatus[podId];
      },
      standingsFor(id) {
        const t = latest.current.find((item) => item.id === id);
        return t ? standings(t) : [];
      },
    };
  }, [tournaments, ownerId, ready, remoteError, isSuperAdmin, podStatus]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useTournaments() {
  const value = useContext(Context);
  if (!value) throw new Error('TournamentProvider no disponible');
  return value;
}
export function useTournament(id?: string) {
  return useTournaments().tournaments.find((t) => t.id === id);
}
