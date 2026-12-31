import { withImage } from '@/data/venueRepository';
import { countryOf } from '@/domain/countries';
import type {
  SharedVenue,
  SimilarVenue,
  VenueDraft,
  VenuePermission,
  VenueRelation,
} from '@/domain/venues';
import { loadSupabase } from '@/lib/supabase/client';

// Compartir sedes necesita la migración 20270123120000. Sin ella (o en la demo) no se ofrece.
const MISSING = 'PGRST202';

/** Sedes de otras cuentas que podrían ser la que se está agregando. */
export async function findSimilarVenues(draft: VenueDraft): Promise<SimilarVenue[]> {
  const db = await loadSupabase();
  if (!db) return [];
  const { data, error } = await db.rpc('find_similar_venues', {
    p_name: draft.name,
    p_country: countryOf(draft),
    p_canton: draft.canton,
    // Una sede privada (una casa, por ejemplo) no se compara por cercanía: solo por su nombre.
    // La función acepta nulos, pero los tipos generados no lo dicen.
    p_latitude: (draft.isPublic ? draft.latitude : null) as number,
    p_longitude: (draft.isPublic ? draft.longitude : null) as number,
  });
  if (error?.code === MISSING) return [];
  if (error) throw error;
  return ((data ?? []) as unknown as SimilarVenue[]).map((venue) => withImage(db, venue));
}

/** Respuesta al pedir permiso; 'pending' y 'accepted' son de una solicitud anterior. */
export type VenueRequestResult = 'sent' | Exclude<VenueRelation, 'none'> | 'not_found' | 'limit';

export async function requestVenuePermission(venueId: string, message: string) {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  const { data, error } = await db.rpc('request_venue_permission', {
    p_venue_id: venueId,
    p_message: message,
  });
  if (error) throw error;
  return data as VenueRequestResult;
}

/** Sedes ajenas que se pueden usar o se pidieron. Con `ownerId`, la administración ve las de esa cuenta. */
export async function loadSharedVenues(ownerId?: string): Promise<SharedVenue[]> {
  const db = await loadSupabase();
  if (!db) return [];
  const { data, error } = await db.rpc('get_shared_venues', ownerId ? { p_owner: ownerId } : {});
  if (error?.code === MISSING) return [];
  if (error) throw error;
  return ((data ?? []) as unknown as SharedVenue[]).map((venue) => withImage(db, venue));
}

/** Quién pidió permiso para las sedes propias y quién ya lo tiene; `undefined` si no se puede compartir. */
export async function loadVenuePermissions(): Promise<VenuePermission[] | undefined> {
  const db = await loadSupabase();
  if (!db) return undefined;
  const { data, error } = await db.rpc('get_venue_permissions');
  if (error?.code === MISSING) return undefined;
  if (error) throw error;
  return (data ?? []) as unknown as VenuePermission[];
}

/** Solicitudes por responder, para el aviso del menú. */
export async function countVenueRequests() {
  const db = await loadSupabase();
  if (!db) return 0;
  const { data, error } = await db.rpc('count_venue_requests');
  if (error?.code === MISSING) return 0;
  if (error) throw error;
  return Number(data ?? 0);
}

/** Falso si la solicitud ya no estaba pendiente. */
export async function answerVenueRequest(id: string, accept: boolean) {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  const { data, error } = await db.rpc('answer_venue_request', { p_id: id, p_accept: accept });
  if (error) throw error;
  return data === true;
}

/** Quita un permiso, cancela una solicitud o retira de la lista una rechazada. */
export async function removeVenuePermission(id: string) {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  const { error } = await db.rpc('remove_venue_permission', { p_id: id });
  if (error) throw error;
}
