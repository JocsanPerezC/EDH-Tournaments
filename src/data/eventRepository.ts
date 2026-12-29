import {
  cancelDemoDate,
  deleteDemoEvent,
  demoEvents,
  saveDemoEvent,
  setDemoEventImage,
} from '@/data/demoEvents';
import {
  dataUrl,
  discardImages,
  imageUrl,
  replaceImage,
  tournamentImagePaths,
} from '@/data/imageStorage';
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

function withImage<T extends EventSeries>(db: Client, event: T): T {
  if (!event.imagePath) return event;
  return { ...event, imageUrl: imageUrl(db, 'event-images', event.imagePath) };
}

export async function listEvents(local: Tournament[]): Promise<EventSeries[]> {
  const db = await loadSupabase();
  if (!db) return demoEvents(local);
  const { data, error } = await db.rpc('list_events');
  if (error) throw error;
  return ((data ?? []) as unknown as EventSeries[]).map((event) => withImage(db, event));
}

/** El último evento en que se inscribió la cuenta. Falla si falta la migración 20270119120000. */
export async function loadLastEvent(): Promise<EventSeries | undefined> {
  const db = await loadSupabase();
  if (!db) return undefined;
  const { data, error } = await db.rpc('get_my_last_event');
  if (error) throw error;
  return data ? withImage(db, data as unknown as EventSeries) : undefined;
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

/** Cambia la imagen, o la quita con `null`. El evento ya tiene que estar guardado. */
export async function setEventImage(id: string, image: Blob | null) {
  const db = await loadSupabase();
  if (!db) return setDemoEventImage(id, image ? await dataUrl(image) : undefined);
  await replaceImage(db, 'event-images', id, image, async (path) => {
    const { data, error } = await db.rpc('set_event_image', {
      event_id: id,
      // La función acepta `null` para quitarla; los tipos generados no lo indican.
      path: path as string,
    });
    if (error) throw error;
    return data;
  });
}

export async function deleteEvent(id: string, local: Tournament[], imagePath?: string | null) {
  const db = await loadSupabase();
  if (!db) return deleteDemoEvent(id, local);
  // Se borra con sus torneos: después ya no se podría saber qué fotos tenían.
  const { data: editions } = await db.from('tournaments').select('*').eq('event_id', id);
  const { error } = await db.rpc('delete_event', { event_id: id });
  if (error) throw error;
  await discardImages(db, 'event-images', [imagePath]);
  await discardImages(db, 'tournament-images', (editions ?? []).flatMap(tournamentImagePaths));
}

export async function cancelEventDate(id: string, date: string, local: Tournament[]) {
  const db = await loadSupabase();
  if (!db) return cancelDemoDate(id, date, local);
  const { error } = await db.rpc('cancel_event_date', { event_id: id, event_date: date });
  if (error) throw error;
}
