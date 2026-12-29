import { withImage } from '@/data/venueRepository';
import type { Venue } from '@/domain/venues';
import { loadSupabase } from '@/lib/supabase/client';

// Seguir sedes necesita la migración 20270119120000. Sin ella (o en la demo) no se ofrece.
const MISSING = 'PGRST202';

/** Sedes públicas que sigue la cuenta, primero la última; `undefined` si aún no se puede seguir. */
export async function loadFollowedVenues(): Promise<Venue[] | undefined> {
  const db = await loadSupabase();
  if (!db) return undefined;
  const { data, error } = await db.rpc('get_followed_venues');
  if (error?.code === MISSING) return undefined;
  if (error) throw error;
  return ((data ?? []) as unknown as Venue[]).map((venue) => withImage(db, venue));
}

/** Sigue una sede o deja de seguirla. Falla si se quiere seguir una que ya no es pública. */
export async function setVenueFollow(id: string, follow: boolean) {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  const { data, error } = await db.rpc('set_venue_follow', { p_venue_id: id, p_follow: follow });
  if (error) throw error;
  if (data !== follow) throw new Error('venue_not_public');
}

/** Cuántos jugadores siguen cada sede propia, por id; las que no sigue nadie no salen. */
export async function loadVenueFollowers(): Promise<Record<string, number>> {
  const db = await loadSupabase();
  if (!db) return {};
  const { data, error } = await db.rpc('get_venue_followers');
  if (error?.code === MISSING) return {};
  if (error) throw error;
  return (data ?? {}) as Record<string, number>;
}
