import {
  demoEvents,
  demoVenues,
  deleteDemoVenue,
  saveDemoVenue,
  setDemoVenueImage,
} from '@/data/demoEvents';
import { dataUrl, discardImages, imageUrl, replaceImage } from '@/data/imageStorage';
import { LEGACY_COUNTRY, countryOf } from '@/domain/countries';
import type { PublicVenue, Venue, VenueDraft } from '@/domain/venues';
import type { Tournament } from '@/domain/types';
import { loadSupabase } from '@/lib/supabase/client';

const fields = 'id, name, province, canton, district, address, latitude, longitude, phone, website';

type Client = NonNullable<Awaited<ReturnType<typeof loadSupabase>>>;
/** Las funciones públicas mandan la ruta de la foto; a la interfaz llega su dirección. */
export const withImage = <T extends Venue>(db: Client, venue: T & { imagePath?: string }): T => ({
  ...venue,
  imageUrl: imageUrl(db, 'venue-images', venue.imagePath),
});

// null indica que la base aún usa las ubicaciones dentro de cada evento.
// La administración lee las sedes de todas las cuentas: con `ownerId` recibe solo las de esa.
export async function listVenues(ownerId?: string) {
  const db = await loadSupabase();
  if (!db)
    return { venues: demoVenues().sort((a, b) => a.name.localeCompare(b.name)), canPublish: true };
  const owner = ownerId ? { owner_id: ownerId } : {};
  const latest = await db
    .from('venues')
    .select(`${fields},country,isPublic:is_public,imagePath:image_path`)
    .match(owner)
    .order('name');
  if (!latest.error)
    return {
      venues: latest.data.map(({ imagePath, ...venue }) => ({
        ...venue,
        imageUrl: imageUrl(db, 'venue-images', imagePath),
      })),
      canPublish: true,
    };
  // Falta alguna columna: se prueba sin la foto, después sin el país y al final sin la visibilidad.
  const current = await db
    .from('venues')
    .select(`${fields},country,isPublic:is_public`)
    .match(owner)
    .order('name');
  if (!current.error) return { venues: current.data, canPublish: true };
  const { data, error } = await db
    .from('venues')
    .select(`${fields},isPublic:is_public`)
    .match(owner)
    .order('name');
  if (!error) return { venues: data, canPublish: true };
  if (error.code === 'PGRST205' || error.code === '42P01')
    return { venues: null, canPublish: false };
  if (error.code !== '42703' && error.code !== 'PGRST204') throw error;
  const legacy = await db.from('venues').select(fields).match(owner).order('name');
  if (legacy.error) throw legacy.error;
  return { venues: legacy.data, canPublish: false };
}

/** Nombre de las sedes propias y de las `shared`, por su id y por el de cada evento que las usa. */
export async function listVenueNames(
  shared: Pick<Venue, 'id' | 'name'>[] = [],
): Promise<Map<string, string>> {
  const db = await loadSupabase();
  if (!db)
    return new Map([
      ...demoVenues().map((venue): [string, string] => [venue.id, venue.name]),
      ...demoEvents([]).map((event): [string, string] => [event.id, event.venue]),
    ]);
  const [venues, events] = await Promise.all([
    db.from('venues').select('id, name'),
    db.from('events').select('id, venue_id'),
  ]);
  if (venues.error) throw venues.error;
  const names = new Map([...shared, ...venues.data].map((venue) => [venue.id, venue.name]));
  for (const event of events.data ?? []) {
    const name = names.get(event.venue_id);
    if (name) names.set(event.id, name);
  }
  return names;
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
  if (error?.message === 'venue_limit') throw new Error('venue_limit');
  if (error?.message.includes('venues_hidden_check')) throw new Error('venue_hidden');
  if (error) throw error;
  return { ...data!, country, isPublic };
}

const savedPath = async (db: Client, id: string) =>
  (await db.from('venues').select('image_path').eq('id', id).maybeSingle()).data?.image_path ??
  null;

/** Cambia la foto, o la quita con `null`. Devuelve la dirección para mostrarla. */
export async function setVenueImage(id: string, image: Blob | null) {
  const db = await loadSupabase();
  if (!db) {
    const url = image ? await dataUrl(image) : undefined;
    setDemoVenueImage(id, url);
    return url;
  }
  const path = await replaceImage(db, 'venue-images', id, image, async (next) => {
    const previous = await savedPath(db, id);
    // `single` falla si la sede no es de esta cuenta.
    const { error } = await db
      .from('venues')
      .update({ image_path: next })
      .eq('id', id)
      .select('id')
      .single();
    if (error) throw error;
    return previous;
  });
  return imageUrl(db, 'venue-images', path);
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
  // Antes de borrar: después ya no se podría saber qué foto tenía.
  const path = await savedPath(db, id);
  const { error } = await db.from('venues').delete().eq('id', id).select('id').single();
  if (error?.code === '23503') throw new Error('venue_in_use');
  if (error) throw error;
  await discardImages(db, 'venue-images', [path]);
}

export async function listPublicVenues(): Promise<Venue[] | undefined> {
  const db = await loadSupabase();
  if (!db) return demoVenues().filter((v) => v.isPublic);
  const { data, error } = await db.rpc('list_public_venues');
  if (error?.code === 'PGRST202') return undefined;
  if (error) throw error;
  return ((data ?? []) as unknown as Venue[]).map((venue) => withImage(db, venue));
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
    return data ? withImage(db, data as unknown as PublicVenue) : undefined;
  }
  const venue = demoVenues().find((v) => v.id === id && v.isPublic);
  if (!venue) return;
  const events = demoEvents(local).filter((e) => e.venueId === id && e.visibility === 'public');
  const eventIds = new Set(events.map((e) => e.id));
  const tournaments = local
    .filter(
      (t) => t.isPublic && (t.eventId ? eventIds.has(t.eventId) : t.isListed && t.venueId === id),
    )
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
