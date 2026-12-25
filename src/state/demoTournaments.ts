import { uid, type Tournament } from '@/domain/types';

const storageKey = 'torneos-tcg.tournaments.v1';
const samplePlayers = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Felipe', 'Gabriela', 'Hugo'].map(
  (name, index) => ({ id: uid(), name, active: true, tieBreaker: index + 1 }),
);
/** Torneos del modo demo (sin Supabase): los guardados en el navegador o uno de ejemplo. */
export function loadDemoTournaments(): Tournament[] {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored)
      return JSON.parse(stored).map((tournament: Tournament) => ({
        ...tournament,
        information: tournament.information ?? '',
        maxPlayers: tournament.maxPlayers ?? 32,
        maxTables: tournament.maxTables ?? 8,
        tracksKills: tournament.tracksKills ?? true,
        tracksFirstBlood: tournament.tracksFirstBlood ?? false,
      }));
  } catch {}
  return [
    {
      id: 'demo',
      ownerId: 'local-organizer',
      name: 'Liga',
      format: 'Commander',
      information: '',
      plannedRounds: 3,
      status: 'activo',
      isPublic: false,
      publicSlug: 'torneos-tcg-demo',
      maxPlayers: 32,
      maxTables: 8,
      tracksKills: true,
      tracksFirstBlood: false,
      players: samplePlayers,
      rounds: [],
      createdAt: new Date().toISOString(),
    },
  ];
}

export function saveDemoTournaments(tournaments: Tournament[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tournaments));
  } catch {
    // Sin almacenamiento disponible, el demo vive solo mientras la pestaña siga abierta.
  }
}
