import { demoEvents, demoVenues, deleteDemoVenue, saveDemoVenue } from '@/data/demoEvents';
import { LEGACY_COUNTRY, countryOf } from '@/domain/countries';
import type { PublicVenue, Venue, VenueDraft } from '@/domain/venues';
import type { Tournament } from '@/domain/types';
import { loadSupabase } from '@/lib/supabase/client';

const fields = 'id, name, province, canton, district, address, latitude, longitude, phone, website';

// null indica que la base aún usa las ubicaciones dentro de cada evento.
export async function listVenues() {
  const db = await loadSupabase();
  if (!db)
    return { venues: demoVenues().sort((a, b) => a.name.localeCompare(b.name)), canPublish: true };
  const current = await db
    .from('venues')
    .select(`${fields},country,isPublic:is_public`)
    .order('name');
  if (!current.error) return { venues: current.data, canPublish: true };
  // Falta alguna columna: se prueba sin el país y después sin la visibilidad.
  const { data, error } = await db
    .from('venues')
    .select(`${fields},isPublic:is_public`)
    .order('name');
  if (!error) return { venues: data, canPublish: true };
  if (error.code === 'PGRST205' || error.code === '42P01')
    return { venues: null, canPublish: false };
  if (error.code !== '42703' && error.code !== 'PGRST204') throw error;
  const legacy = await db.from('venues').select(fields).order('name');
  if (legacy.error) throw legacy.error;
  return { venues: legacy.data, canPublish: false };
}

export async function saveVenue(draft: VenueDraft, id?: string): Promise<Venue> {
  const db = await loadSupabase();
  if (!db) return saveDemoVenue(draft, id);
  const venues = db.from('venues');
  const { isPublic, country = LEGACY_COUNTRY, ...place } = draft;
  const payload = { ...place, ...(isPublic !== undefined && { is_public: isPublic }) };
  const write = (values: typeof payload & { country?: string }) =>
    (id ? venues.update(values).eq('id', id) : venues.insert(values)).select(fields).single();
  let { data, error } = await write({ ...payload, country });
  // Sin 20261230120000 no se puede guardar el país. Solo se omite si es el que tendrá después.
  if (error?.code === 'PGRST204' && country === LEGACY_COUNTRY)
    ({ data, error } = await write(payload));
  if (error?.message.includes('venues_hidden_check')) throw new Error('venue_hidden');
  if (error) throw error;
  return { ...data!, country, isPublic };
}

export type VenueArea = Pick<Venue, 'province' | 'canton'>;

/** Regiones y ciudades ya usadas en un país. Son una ayuda: si fallan, se escribe sin ellas. */
export async function listVenueAreas(country: string): Promise<VenueArea[]> {
  const db = await loadSupabase();
  if (!db) return demoVenues().filter((venue) => countryOf(venue) === country);
  const { data } = await db.rpc('list_venue_areas', { country });
  return (data ?? []) as unknown as VenueArea[];
}

export async function deleteVenue(id: string, local: Tournament[]) {
  const db = await loadSupabase();
  if (!db) return deleteDemoVenue(id, local);
  const { error } = await db.from('venues').delete().eq('id', id).select('id').single();
  if (error?.code === '23503') throw new Error('venue_in_use');
  if (error) throw error;
}

export async function listPublicVenues(): Promise<Venue[] | undefined> {
  const db = await loadSupabase();
  if (!db) return demoVenues().filter((v) => v.isPublic);
  const { data, error } = await db.rpc('list_public_venues');
  if (error?.code === 'PGRST202') return undefined;
  if (error) throw error;
  return (data ?? []) as unknown as Venue[];
}

export async function getPublicVenue(
  id: string,
  local: Tournament[],
): Promise<PublicVenue | undefined> {
  const db = await loadSupabase();
  if (db) {
    const { data, error } = await db.rpc('get_public_venue', { venue_id: id });
    if (error?.code === 'PGRST202' || error?.code === '22P02') return;
    if (error) throw error;
    return (data ?? undefined) as unknown as PublicVenue | undefined;
  }
  const venue = demoVenues().find((v) => v.id === id && v.isPublic);
  if (!venue) return;
  const events = demoEvents(local).filter((e) => e.venueId === id && e.visibility === 'public');
  const eventIds = new Set(events.map((e) => e.id));
  const tournaments = local
    .filter((t) => t.isPublic && (t.eventId ? eventIds.has(t.eventId) : t.venueId === id))
    .map(({ id, name, format, status, publicSlug, eventDate, createdAt, players }) => ({
      id,
      name,
      format,
      status,
      publicSlug,
      eventDate,
      createdAt,
      players: players.length,
    }));
  return { ...venue, events, tournaments };
}
