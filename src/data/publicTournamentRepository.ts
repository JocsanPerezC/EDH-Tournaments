import { imageUrl } from '@/data/imageStorage';
import { demoVenues } from '@/data/demoEvents';
import type { PublicTournament } from '@/domain/publicTournaments';
import type { Tournament } from '@/domain/types';
import { loadSupabase } from '@/lib/supabase/client';

/** Torneos públicos de Explorar. `undefined` mientras falte la migración que los publica. */
export async function listPublicTournaments(
  local: Tournament[],
): Promise<PublicTournament[] | undefined> {
  const db = await loadSupabase();
  if (!db) return demoTournaments(local);
  const { data, error } = await db.rpc('list_public_tournaments');
  if (error?.code === 'PGRST202') return undefined;
  if (error) throw error;
  type Row = PublicTournament & { imagePath: string | null };
  return ((data ?? []) as unknown as Row[]).map(({ imagePath, ...tournament }) => ({
    ...tournament,
    imageUrl: imageUrl(db, 'tournament-images', imagePath),
  }));
}

function demoTournaments(local: Tournament[]): PublicTournament[] {
  const venues = demoVenues().filter((venue) => venue.isPublic);
  return local
    .filter((t) => t.isListed && !t.eventId && t.status === 'activo')
    .map((t) => ({
      id: t.id,
      name: t.name,
      format: t.format,
      publicSlug: t.publicSlug,
      createdAt: t.createdAt,
      plannedRounds: t.plannedRounds,
      freeTables: t.freeTables,
      maxPlayers: t.maxPlayers,
      maxBracket: t.maxBracket ?? null,
      imageUrl: t.imageUrl,
      players: t.players.filter((player) => player.active).length,
      rounds: t.rounds.length,
      place: venues.find((venue) => venue.id === t.venueId) ?? null,
    }));
}
