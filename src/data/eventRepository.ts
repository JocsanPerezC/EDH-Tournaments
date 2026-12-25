import { cancelDemoDate, deleteDemoEvent, demoEvents, saveDemoEvent } from '@/data/demoEvents';
import {
  eventDraftFields,
  type EventDetail,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import type { Tournament } from '@/domain/types';
import { loadSupabase } from '@/lib/supabase/client';
import type { Json } from '@/lib/supabase/database.types';

export async function listEvents(local: Tournament[]): Promise<EventSeries[]> {
  const db = await loadSupabase();
  if (!db) return demoEvents(local);
  const { data, error } = await db.rpc('list_events');
  if (error) throw error;
  return (data ?? []) as unknown as EventSeries[];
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
  return (data ?? undefined) as unknown as EventDetail | undefined;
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

export async function deleteEvent(id: string, local: Tournament[]) {
  const db = await loadSupabase();
  if (!db) return deleteDemoEvent(id, local);
  const { error } = await db.rpc('delete_event', { event_id: id });
  if (error) throw error;
}

export async function cancelEventDate(id: string, date: string, local: Tournament[]) {
  const db = await loadSupabase();
  if (!db) return cancelDemoDate(id, date, local);
  const { error } = await db.rpc('cancel_event_date', { event_id: id, event_date: date });
  if (error) throw error;
}
