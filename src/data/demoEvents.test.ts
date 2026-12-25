// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { newEventDraft } from '@/domain/events';
import { eventLocation, newVenueDraft } from '@/domain/venues';
import {
  cancelDemoDate,
  demoEvents,
  saveDemoEvent,
  syncDemoEvents,
  demoVenues,
  deleteDemoVenue,
  deleteDemoEvent,
  saveDemoVenue,
} from '@/data/demoEvents';

const saturday = new Date('2026-12-26T06:00:00Z');
const draft = {
  ...newEventDraft(),
  startsOn: '2026-12-26',
  timeZone: 'America/Costa_Rica',
  startTime: '14:00',
  weekdays: [6],
  target: 1,
};
afterEach(() => {
  localStorage.removeItem('torneos-tcg.events.v1');
  localStorage.removeItem('torneos-tcg.venues.v1');
});
describe('Sedes locales', () => {
  const place = { ...newVenueDraft(), name: 'Tienda', province: 'Alajuela', canton: 'San Carlos' };
  it('agrupa ubicaciones anteriores idénticas sin mezclar direcciones diferentes', () => {
    const legacy = {
      ...draft,
      venue: place.name,
      province: place.province,
      canton: place.canton,
      exceptions: [],
    };
    localStorage.setItem(
      'torneos-tcg.events.v1',
      JSON.stringify([
        { ...legacy, id: 'a' },
        { ...legacy, id: 'b' },
        { ...legacy, id: 'c', address: 'Otra calle' },
      ]),
    );
    const venues = demoVenues();
    expect(venues).toHaveLength(2);
    const events = demoEvents([]);
    expect(events[0].venueId).toEqual(events[1].venueId);
    expect(events[0].venueId).not.toEqual(events[2].venueId);
    expect(demoVenues()).toEqual(venues);
  });
  it('actualiza todas las series, protege la sede en uso y permite reasignarla', () => {
    const first = saveDemoVenue(place);
    const second = saveDemoVenue({ ...place, name: 'Otra sede' });
    const ids = ['a', 'b'].map((name) =>
      saveDemoEvent({ ...draft, name, ...eventLocation(first) }, []),
    );
    saveDemoVenue({ ...place, district: 'Quesada', phone: '+506 2000 0000' }, first.id);
    expect(demoEvents([]).map((item) => item.district)).toEqual(['Quesada', 'Quesada']);
    expect(() => deleteDemoVenue(first.id)).toThrow('venue_in_use');
    for (const id of ids) saveDemoEvent({ ...draft, id, ...eventLocation(second) }, []);
    deleteDemoVenue(first.id);
    expect(demoVenues()).toEqual([second]);
    expect(() => saveDemoEvent({ ...draft, ...eventLocation(first) }, [])).toThrow('event_venue');
  });
});

describe('Jornadas locales', () => {
  it('genera una sola edición por día y conserva la hora programada al cambiar la plantilla', () => {
    const id = saveDemoEvent(draft, []);
    const editions = syncDemoEvents([], saturday);
    expect(editions).toHaveLength(1);
    expect(editions[0].eventStartsAt).toBe('2026-12-26T20:00:00.000Z');
    saveDemoEvent({ ...draft, id, startTime: '12:00', format: 'cEDH' }, editions);
    expect(syncDemoEvents(editions, saturday)).toEqual(editions);
    expect(demoEvents(editions)[0].activeTimes?.['2026-12-26']).toBe('14:00');
    expect(syncDemoEvents(editions, new Date('2026-12-27T19:59:59Z'))).toEqual(editions);
    const next = syncDemoEvents(editions, new Date('2026-12-27T20:00:00Z'));
    expect(next).toHaveLength(0);
    expect(demoEvents(next)[0].exceptions[0]).toMatchObject({
      status: 'missed',
      date: '2026-12-26',
    });
    expect(syncDemoEvents(next, new Date('2027-01-02T06:00:00Z'))[0].format).toBe('cEDH');
  });
  it('elimina solo un evento finalizado y retira sus jornadas sin tocar las demás', () => {
    const id = saveDemoEvent(draft, []);
    const other = saveDemoEvent(draft, []);
    const items = syncDemoEvents([], saturday);
    expect(items).toHaveLength(2);
    expect(() => deleteDemoEvent(id, items)).toThrow('event_not_ended');
    saveDemoEvent({ ...draft, id, status: 'ended' }, items);
    deleteDemoEvent(id, items);
    const left = syncDemoEvents(items, saturday);
    expect(left.map((t) => t.eventId)).toEqual([other]);
    saveDemoEvent({ ...draft, id: other, status: 'ended' }, left);
    deleteDemoEvent(other, left);
    expect(syncDemoEvents(left, saturday)).toEqual([]);
  });

  it('omite una fecha cancelada y preserva las ediciones que ya iniciaron', () => {
    const id = saveDemoEvent(draft, []);
    cancelDemoDate(id, draft.startsOn, []);
    expect(syncDemoEvents([], saturday)).toEqual([]);
    const next = syncDemoEvents([], new Date('2027-01-02T06:00:00Z'));
    next[0].rounds.push({ id: 'r', number: 1, seed: 1, status: 'activa', pods: [] });
    expect(() => cancelDemoDate(id, '2027-01-02', next)).toThrow();
    expect(syncDemoEvents(next, new Date('2027-01-09T06:00:00Z'))).toEqual(next);
  });
});
