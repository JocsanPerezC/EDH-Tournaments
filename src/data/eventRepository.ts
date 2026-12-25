import {
  cancelDemoDate,
  deleteDemoEvent,
  demoEvents,
  saveDemoEvent,
  setDemoEventImage,
} from '@/data/demoEvents';
import {
  eventDraftFields,
  type EventDetail,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import type { Tournament } from '@/domain/types';
import { loadSupabase } from '@/lib/supabase/client';
import type { Json } from '@/lib/supabase/database.types';

type Client = NonNullable<Awaited<ReturnType<typeof loadSupabase>>>;
const imageBucket = (db: Client) => db.storage.from('event-images');

function withImage<T extends EventSeries>(db: Client, event: T): T {
  if (!event.imagePath) return event;
  return { ...event, imageUrl: imageBucket(db).getPublicUrl(event.imagePath).data.publicUrl };
}

export async function listEvents(local: Tournament[]): Promise<EventSeries[]> {
  const db = await loadSupabase();
  if (!db) return demoEvents(local);
  const { data, error } = await db.rpc('list_events');
  if (error) throw error;
  return ((data ?? []) as unknown as EventSeries[]).map((event) => withImage(db, event));
}

/** Nombre de cada evento propio, para decir a cuál pertenece un torneo. */
export async function listEventNames(): Promise<Map<string, string>> {
  const db = await loadSupabase();
  if (!db) return new Map(demoEvents([]).map((event) => [event.id, event.name]));
  const { data, error } = await db.from('events').select('id, name');
  if (error) throw error;
  return new Map(data.map((event) => [event.id, event.name]));
}

export async function getEventState(id: string) {
  const db = await loadSupabase();
  if (!db) {
    const event = demoEvents([]).find((item) => item.id === id);
    return event && { ended: event.status === 'ended', target: event.target };
  }
  const { data, error } = await db
    .from('events')
    .select('status, target')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? { ended: data.status === 'ended', target: data.target } : undefined;
}

export async function getEvent(
  id: string,
  local: Tournament[],
  preview = false,
): Promise<EventDetail | undefined> {
  const db = await loadSupabase();
  if (!db) {
    const event = demoEvents(local).find((e) => e.id === id);
    if (event && preview && !event.venuePublic) {
      Object.assign(event, {
        venueId: undefined,
        address: '',
        district: '',
        phone: '',
        website: '',
        latitude: null,
        longitude: null,
        venuePublic: false,
      });
    }
    return (
      event && { ...event, canManage: true, tournaments: local.filter((t) => t.eventId === id) }
    );
  }
  const { data, error } = await db.rpc('get_event', { event_id: id });
  if (error) throw error;
  return data ? withImage(db, data as unknown as EventDetail) : undefined;
}

export async function saveEvent(draft: EventDraft, local: Tournament[]): Promise<string> {
  // Al pausar o editar se recibe la serie completa. Solo se escribe la plantilla.
  const payload = eventDraftFields(draft);
  const db = await loadSupabase();
  if (!db) return saveDemoEvent(payload, local);
  const { data, error } = await db.rpc('save_event', { payload: payload as unknown as Json });
  if (error) throw error;
  return data;
}

/** Un archivo que no se pudo borrar queda sin uso y no afecta al evento. */
async function discardImage(db: Client, path: string | null | undefined) {
  if (path)
    await imageBucket(db)
      .remove([path])
      .catch(() => undefined);
}

/** Cambia la imagen, o la quita con `null`. El evento ya tiene que estar guardado. */
export async function setEventImage(id: string, image: Blob | null) {
  const db = await loadSupabase();
  if (!db) return setDemoEventImage(id, image ? await dataUrl(image) : undefined);
  // Un nombre nuevo por imagen evita que se siga viendo la anterior en caché.
  const path = image && id + '/' + crypto.randomUUID();
  if (image) {
    const { error } = await imageBucket(db).upload(path!, image, { contentType: image.type });
    if (error) throw error;
  }
  const { data, error } = await db.rpc('set_event_image', { event_id: id, path });
  if (error) {
    await discardImage(db, path);
    throw error;
  }
  await discardImage(db, data);
}

function dataUrl(image: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(image);
  });
}

export async function deleteEvent(id: string, local: Tournament[], imagePath?: string | null) {
  const db = await loadSupabase();
  if (!db) return deleteDemoEvent(id, local);
  const { error } = await db.rpc('delete_event', { event_id: id });
  if (error) throw error;
  await discardImage(db, imagePath);
}

export async function cancelEventDate(id: string, date: string, local: Tournament[]) {
  const db = await loadSupabase();
  if (!db) return cancelDemoDate(id, date, local);
  const { error } = await db.rpc('cancel_event_date', { event_id: id, event_date: date });
  if (error) throw error;
}
