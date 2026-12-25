import { lazy, Suspense, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, LocateFixed, MapPin, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterSelect, SearchField } from '@/components/ui/FilterControls';
import {
  eventStatus,
  eventTime,
  localDate,
  upcomingDates,
  type EventSeries,
} from '@/domain/events';
import { BRACKETS } from '@/domain/tournamentRules';
import { useEventLocation, type EventLocation } from '@/components/venues/useEventLocation';
import { venueAddress, type Venue, type VenuePoint } from '@/domain/venues';
import { ExplorerViews } from '@/features/events/components/ExplorerViews';
import type { ExplorerPin } from '@/features/events/components/ExplorerMap';

function MapUnavailable() {
  const { t } = useTranslation();
  return (
    <p className="app-field-error" role="alert">
      {t('app.eventFields.mapFailed')}
    </p>
  );
}

const ExplorerMap = lazy(() =>
  import('@/features/events/components/ExplorerMap').catch(() => ({ default: MapUnavailable })),
);

function distanceKm(point: EventLocation | null, event: VenuePoint) {
  if (!point || event.latitude === null || event.longitude === null) return Infinity;
  const radians = Math.PI / 180;
  const a =
    Math.sin(((event.latitude - point.latitude) * radians) / 2) ** 2 +
    Math.cos(event.latitude * radians) *
      Math.cos(point.latitude * radians) *
      Math.sin(((event.longitude - point.longitude) * radians) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

const normalize = (value: string) =>
  value.trim().toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const empty = { query: '', province: '', canton: '', format: '', date: '', bracket: '' };

export function EventExplorer({ events, venues }: { events: EventSeries[]; venues?: Venue[] }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [params] = useSearchParams();
  const view = {
    hasDirectory: venues !== undefined,
    venues: venues !== undefined && params.get('tab') === 'venues',
    map: params.get('view') === 'map',
  };
  const eventFilters = useState(empty);
  const venueFilters = useState(empty);
  const [filters, setFilters] = view.venues ? venueFilters : eventFilters;
  const [point, setPoint] = useState<EventLocation | null>(null);
  const { locate, state } = useEventLocation();
  const { query, province, date, canton, format, bracket } = filters;
  const visible = (view.venues ? [] : events).filter(
    (event) => event.visibility === 'public' && eventStatus(event) === 'active',
  );
  const places = view.venues ? (venues?.filter((v) => v.isPublic) ?? []) : [];
  const matchesArea = (place: Venue | EventSeries) => {
    if ((province && place.province !== province) || (canton && place.canton !== canton))
      return false;
    if (!query) return true;
    const fields = [place.name, place.canton, place.province];
    if ('venue' in place) fields.push(place.venue);
    if (!('venue' in place) || place.venuePublic !== false)
      fields.push(place.district ?? '', place.address);
    return normalize(fields.join(' ')).includes(normalize(query));
  };
  const venueMatches = places
    .filter(matchesArea)
    .map((venue) => ({ venue, km: distanceKm(point, venue) }))
    .sort((a, b) => a.km - b.km || a.venue.name.localeCompare(b.venue.name, i18n.language));
  const matches = visible
    .flatMap((event) => {
      if (
        !matchesArea(event) ||
        (format && event.format !== format) ||
        (bracket && Number(bracket) !== event.maxBracket) ||
        (date && date < localDate(event.timeZone))
      )
        return [];
      const [next] = upcomingDates(event, 1, date || undefined);
      if (!next || (date && next !== date)) return [];
      return [
        { event, next, km: event.venuePublic === false ? Infinity : distanceKm(point, event) },
      ];
    })
    .sort(
      (a, b) =>
        a.km - b.km ||
        a.next.localeCompare(b.next) ||
        eventTime(a.event, a.next).localeCompare(eventTime(b.event, b.next)),
    );

  function select(key: 'province' | 'canton' | 'format' | 'bracket', label: string) {
    const values =
      key === 'bracket'
        ? BRACKETS.map(String)
        : [
            ...new Set(
              key === 'format'
                ? visible.map((event) => event.format)
                : (view.venues ? places : visible)
                    .filter((place) => key !== 'canton' || !province || place.province === province)
                    .map((place) => place[key]),
            ),
          ].sort((a, b) => a.localeCompare(b, i18n.language));
    return (
      <FilterSelect
        label={label}
        value={filters[key]}
        onChange={(value) =>
          setFilters({ ...filters, [key]: value, ...(key === 'province' ? { canton: '' } : {}) })
        }
        options={[
          { value: '', label },
          ...values.map((value) => ({
            value,
            label:
              key === 'bracket' ? t('app.tournamentRules.bracketLabel', { bracket: value }) : value,
          })),
        ]}
      />
    );
  }
  const day = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', timeZone: 'UTC' });
  const distance = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'kilometer',
    maximumFractionDigits: 1,
  });
  const count = matches.length + venueMatches.length;
  const pins: ExplorerPin[] = [];
  if (view.map) {
    for (const { event, next } of matches) {
      if (event.venuePublic === false || event.latitude === null || event.longitude === null)
        continue;
      pins.push({
        coords: [event.latitude, event.longitude],
        name: event.name,
        href: '/e/' + event.id,
        detail: [event.venue, weekday.format(new Date(next)), eventTime(event, next)].join(' · '),
      });
    }
    for (const { venue } of venueMatches) {
      if (venue.latitude === null || venue.longitude === null) continue;
      pins.push({
        coords: [venue.latitude, venue.longitude],
        name: venue.name,
        href: '/s/' + venue.id,
        detail: venueAddress(venue),
      });
    }
  }

  return (
    <div className="event-explorer">
      <ExplorerViews id={id} view={view} />
      <div
        className="event-explorer__panel"
        id={id}
        role={view.hasDirectory ? 'tabpanel' : undefined}
        aria-labelledby={view.hasDirectory ? id + (view.venues ? '-venues' : '-events') : undefined}
      >
        <div className="app-panel event-explorer__filters">
          <div className="event-explorer__row">
            <SearchField
              value={query}
              onChange={(query) => setFilters({ ...filters, query })}
              label={t(view.venues ? 'app.eventFields.searchVenues' : 'app.eventFields.search')}
            />
            <Button
              type="button"
              className="app-button app-button--secondary"
              variant="outline"
              aria-pressed={Boolean(point)}
              disabled={state === 'pending'}
              onClick={() => (point ? setPoint(null) : locate(setPoint))}
            >
              <LocateFixed aria-hidden size={17} />
              {state === 'pending' ? t('app.eventFields.locating') : t('app.eventFields.nearby')}
            </Button>
          </div>
          {state === 'unavailable' && (
            <p role="alert" className="app-field-error">
              {t('app.eventFields.locationFailed')}
            </p>
          )}
          <div className="event-explorer__row">
            {select('province', t('app.eventFields.province'))}
            {select('canton', t('app.eventFields.canton'))}
            {!view.venues && (
              <>
                {select('format', t('app.dashboard.filters.format'))}
                {select('bracket', t('app.eventFields.bracket'))}
                <label className="event-explorer__date">
                  {t('app.eventFields.date')}
                  <input
                    className="app-field"
                    type="date"
                    value={date}
                    onChange={(e) => setFilters({ ...filters, date: e.target.value })}
                  />
                </label>
              </>
            )}
          </div>
        </div>
        <div className="event-explorer__count">
          <strong role="status">
            {t(view.venues ? 'app.eventFields.venueResults' : 'app.eventFields.results', { count })}
          </strong>
          {Object.values(filters).some(Boolean) && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setFilters(empty)}>
              {t('app.dashboard.filters.clear')}
            </Button>
          )}
        </div>
        {!count && (
          <p className="app-panel">
            {view.venues
              ? t(places.length ? 'app.eventFields.noVenues' : 'app.eventFields.emptyVenues')
              : t(visible.length ? 'app.eventFields.noMatches' : 'app.eventFields.empty')}
          </p>
        )}
        {pins.length > 0 && (
          <Suspense fallback={<p role="status">{t('app.common.loading')}</p>}>
            <ExplorerMap pins={pins} />
          </Suspense>
        )}
        {view.map && pins.length < count && (
          <p className="events-note">
            {t('app.eventFields.noPin', { count: count - pins.length })}
          </p>
        )}
        <ul className="event-explorer__list">
          {venueMatches.map(({ venue, km }) => (
            <li key={venue.id}>
              <Link className="event-result" to={'/s/' + venue.id}>
                <span className="event-result__stamp event-result__store">
                  <Store size={25} aria-hidden />
                </span>
                <div className="event-result__details">
                  <div className="event-result__when">
                    <span>
                      {venue.canton}, {venue.province}
                    </span>
                    {Number.isFinite(km) && <span>{distance.format(km)}</span>}
                  </div>
                  <h2>{venue.name}</h2>
                  {(venue.district || venue.address) && (
                    <p>
                      <MapPin size={16} aria-hidden />
                      {[venue.district, venue.address].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <ArrowUpRight aria-hidden size={20} />
              </Link>
            </li>
          ))}
          {matches.map(({ event, next, km }) => {
            const date = new Date(next);
            return (
              <li key={event.id}>
                <Link className="event-result" to={`/e/${event.id}`}>
                  {event.imageUrl && (
                    <img className="event-cover" src={event.imageUrl} alt="" loading="lazy" />
                  )}
                  <time className="event-result__stamp" dateTime={next}>
                    <b>{day.format(date)}</b>
                    {month.format(date)}
                  </time>
                  <div className="event-result__details">
                    <div className="event-result__when">
                      <span>
                        {weekday.format(date)} · {eventTime(event, next)}
                      </span>
                      {Number.isFinite(km) && <span>{distance.format(km)}</span>}
                    </div>
                    <h2>{event.name}</h2>
                    <p>
                      <MapPin size={16} aria-hidden />
                      {event.venue} · {event.canton}, {event.province}
                    </p>
                    <div className="event-result__tags">
                      <span>{event.format}</span>
                      {event.maxBracket && (
                        <span>
                          {t('app.tournamentRules.bracketLabel', { bracket: event.maxBracket })}
                        </span>
                      )}
                      {event.price && <span>{event.price}</span>}
                    </div>
                  </div>
                  <ArrowUpRight aria-hidden size={20} />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
