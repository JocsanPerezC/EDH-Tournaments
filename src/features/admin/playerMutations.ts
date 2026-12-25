import { insertPlayers, persistPlayer, removeRemotePlayer } from '@/data/tournamentRepository';

export const errorText = (reason: unknown, fallback: string) =>
  reason instanceof Error ? reason.message : fallback;

export const remoteMutations = {
  insert: insertPlayers,
  persist: persistPlayer,
  remove: removeRemotePlayer,
};

// Vista previa (muestrario): las acciones responden sin tocar Supabase.
export const previewMutations = {
  insert: (async () => undefined) as unknown as typeof insertPlayers,
  persist: (async () => undefined) as unknown as typeof persistPlayer,
  remove: (async () => undefined) as unknown as typeof removeRemotePlayer,
};
