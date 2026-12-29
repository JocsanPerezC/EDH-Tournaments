import type { standings } from '@/domain/scoring';
import type { Pod, Tournament } from '@/domain/types';

export type CreateInput = Pick<
  Tournament,
  | 'name'
  | 'venueId'
  | 'format'
  | 'plannedRounds'
  | 'isPublic'
  | 'isListed'
  | 'tracksKills'
  | 'tracksFirstBlood'
  | 'tracksWinMethod'
  | 'winMethods'
  | 'maxBracket'
  | 'ruleTags'
  | 'tieBreakers'
  | 'companionUrl'
> &
  Partial<Pick<Tournament, 'maxPlayers' | 'maxTables'>> & {
    /** Nombres de jugadores manuales que se inscriben al crearlo (p. ej. al repetir un torneo). */
    players?: string[];
  };
export type PodSaveState = 'saving' | 'failed';
export type TournamentStore = {
  tournaments: Tournament[];
  ready: boolean;
  remoteError?: string;
  refreshTournaments(): Promise<void>;
  createTournament(input: CreateInput): Promise<Tournament>;
  updateTournament(id: string, patch: Partial<Tournament>): void;
  /** Cambia la foto, o la quita con `null`. Falla si no se pudo guardar. */
  setTournamentImage(id: string, image: Blob | null): Promise<void>;
  /** Igual, para la foto de los ganadores. */
  setWinnersImage(id: string, image: Blob | null): Promise<void>;
  /** Resuelve `true` solo si el torneo se borró (en Supabase, cuando la base lo confirma). */
  removeTournament(id: string): Promise<boolean>;
  addPlayers(
    id: string,
    names: string[],
  ): { added: number; addedIds: string[]; duplicate?: string; error?: string };
  renamePlayer(id: string, playerId: string, name: string): string | undefined;
  togglePlayer(id: string, playerId: string): void;
  removePlayer(id: string, playerId: string): string | undefined;
  generateRound(id: string): Promise<string | undefined>;
  startRound(id: string, roundId: string): string | undefined;
  setRoundStatus(id: string, roundId: string, status: 'borrador' | 'activa'): void;
  completeRound(id: string, roundId: string): string | undefined;
  movePlayer(
    id: string,
    roundId: string,
    playerId: string,
    targetPodId: string,
  ): string | undefined;
  /** Devuelve el mensaje del aviso: el error de validación o "Resultado guardado". */
  savePod(id: string, roundId: string, podId: string, pod: Pod): string | undefined;
  /**
   * Estado del envío de una mesa a Supabase: `saving` mientras se guarda, `failed` si no se
   * pudo. Sin definir: guardada (o modo demo, que guarda al instante).
   */
  podSaveState(podId: string): PodSaveState | undefined;
  /** Vuelve a abrir la última ronda terminada para corregir resultados. */
  reopenRound(id: string, roundId: string): string | undefined;
  deleteLastRound(id: string): string | undefined;
  standingsFor(id: string): ReturnType<typeof standings>;
};

/** Lo que las acciones del estado comparten con TournamentProvider. */
export type TournamentActionsContext = {
  /** Última versión de los torneos, aunque React todavía no haya vuelto a dibujar. */
  current: () => Tournament[];
  setTournaments: (change: (items: Tournament[]) => Tournament[]) => void;
  /** Cambia un torneo y guarda el cambio en Supabase. */
  mutate: (
    id: string,
    change: (t: Tournament) => void,
    remoteWork?: (t: Tournament) => Promise<void>,
  ) => void;
  /** Agrega un guardado a la cola de Supabase. */
  run: (work: () => Promise<void>) => void;
  setRemoteError: (message?: string) => void;
};
