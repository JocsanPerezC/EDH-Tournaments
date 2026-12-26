import { lazy, Suspense, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, MapPin, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterMenu, type FilterGroup } from '@/components/ui/FilterMenu';
import { SearchField } from '@/components/ui/FilterControls';
import { SearchSelect } from '@/components/ui/SearchSelect';
import {
  eventStatus,
  eventTime,
  localDate,
  upcomingDates,
  type EventSeries,
} from '@/domain/events';
import { BRACKETS } from '@/domain/tournamentRules';
import { useEventLocation, type EventLocation } from '@/components/venues/useEventLocation';
import { countryName, countryOf, foreignCountry, homeCountry } from '@/domain/countries';
import { cityKey, distanceKm, knownCities, plainText } from '@/domain/places';
import { venueAddress, venueArea, type Venue } from '@/domain/venues';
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

const empty = { query: '', format: '', date: '', bracket: '' };
// Infinity - Infinity no es un orden: dos lugares sin punto empatan.
const compare = (a: number, b: number) => (a === b ? 0 : a - b);
/** Opción de la lista de lugares que usa la ubicación del dispositivo. */
const HERE = ':here';
const RADII = ['10', '25', '50', '100'];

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
  // El lugar elegido vale para Eventos y para Sedes: una ciudad o la ubicación del dispositivo.
  const [city, setCity] = useState('');
  const [here, setHere] = useState<EventLocation | null>(null);
  const [radius, setRadius] = useState('');
  const { locate, state } = useEventLocation();
  const { query, date, format, bracket } = filters;
  const published = events.filter(
    (event) => event.visibility === 'public' && eventStatus(event) === 'active',
  );
  const visible = view.venues ? [] : published;
  const directory = venues?.filter((v) => v.isPublic) ?? [];
  const places = view.venues ? directory : [];
  // Las coordenadas de una sede privada no se usan aunque llegaran.
  const cities = knownCities([...directory, ...published.filter((e) => e.venuePublic !== false)]);
  const point = here ?? cities.get(city) ?? null;
  /** Sin punto público se ordena por el centro de su ciudad, pero no se muestra la distancia. */
  const distances = (place: Venue | EventSeries) => {
    const hidden = 'venue' in place && place.venuePublic === false;
    const km = hidden ? Infinity : distanceKm(point, place);
    const order = Number.isFinite(km) ? km : distanceKm(point, cities.get(cityKey(place))) + 0.001;
    // Sin elegir un lugar, primero lo del propio país.
    return { km, order: point ? order : Number(countryOf(place) !== homeCountry()) };
  };
  const inRadius = ({ order }: { order: number }) => !point || !radius || order <= Number(radius);
  const matchesQuery = (place: Venue | EventSeries) => {
    if (!query) return true;
    const fields = [
      place.name,
      place.canton,
      place.province,
      countryName(countryOf(place), i18n.language),
    ];
    if ('venue' in place) fields.push(place.venue);
    if (!('venue' in place) || place.venuePublic !== false)
      fields.push(place.district ?? '', place.address);
    return plainText(fields.join(' ')).includes(plainText(query));
  };
  const venueMatches = places
    .filter(matchesQuery)
    .map((venue) => ({ venue, ...distances(venue) }))
    .filter(inRadius)
    .sort(
      (a, b) =>
        compare(a.order, b.order) || a.venue.name.localeCompare(b.venue.name, i18n.language),
    );
  const matches = visible
    .flatMap((event) => {
      if (
        !matchesQuery(event) ||
        (format && event.format !== format) ||
        (bracket && Number(bracket) !== event.maxBracket) ||
        (date && date < localDate(event.timeZone))
      )
        return [];
      const [next] = upcomingDates(event, 1, date || undefined);
      if (!next || (date && next !== date)) return [];
      return [{ event, next, ...distances(event) }];
    })
    .filter(inRadius)
    .sort(
      (a, b) =>
        compare(a.order, b.order) ||
        a.next.localeCompare(b.next) ||
        eventTime(a.event, a.next).localeCompare(eventTime(b.event, b.next)),
    );

  const formats = [...new Set(visible.map((event) => event.format))].sort((a, b) =>
    a.localeCompare(b, i18n.language),
  );
  const groups: FilterGroup[] = [];
  if (point)
    groups.push({
      name: 'radius',
      label: t('app.eventFields.radius'),
      value: radius,
      onChange: setRadius,
      options: [
        { value: '', label: t('app.eventFields.anyRadius') },
        ...RADII.map((km) => ({ value: km, label: t('app.eventFields.within', { km }) })),
      ],
    });
  // El formato solo aparece si hay eventos de más de un formato.
  if (formats.length > 1 || format)
    groups.push({
      name: 'format',
      label: t('app.dashboard.filters.format'),
      value: format,
      onChange: (format) => setFilters({ ...filters, format }),
      options: [
        { value: '', label: t('app.dashboard.filters.allFormats') },
        ...formats.map((value) => ({ value, label: value })),
      ],
    });
  if (!view.venues)
    groups.push({
      name: 'bracket',
      label: t('app.eventFields.bracket'),
      value: bracket,
      onChange: (bracket) => setFilters({ ...filters, bracket }),
      options: [
        { value: '', label: t('app.eventFields.anyBracket') },
        ...BRACKETS.map((value) => ({
          value: String(value),
          label: t('app.tournamentRules.bracketLabel', { bracket: value }),
        })),
      ],
    });
  const applied = [point && radius, format, bracket, date].filter(Boolean).length;
  const day = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', timeZone: 'UTC' });
  const distance = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'kilometer',
    maximumFractionDigits: 1,
  });
  const count = matches.length + venueMatches.length;
  const pins: (ExplorerPin & { km: number })[] = [];
  if (view.map) {
    for (const { event, next, km } of matches) {
      if (event.venuePublic === false || event.latitude === null || event.longitude === null)
        continue;
      pins.push({
        km,
        coords: [event.latitude, event.longitude],
        name: event.name,
        href: '/e/' + event.id,
        detail: [event.venue, weekday.format(new Date(next)), eventTime(event, next)].join(' · '),
      });
    }
    for (const { venue, km } of venueMatches) {
      if (venue.latitude === null || venue.longitude === null) continue;
      pins.push({
        km,
        coords: [venue.latitude, venue.longitude],
        name: venue.name,
        href: '/s/' + venue.id,
        detail: venueAddress(venue, foreignCountry(venue, i18n.language)),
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
        <div className="event-explorer__filters">
          <SearchField
            value={query}
            onChange={(query) => setFilters({ ...filters, query })}
            label={t(view.venues ? 'app.eventFields.searchVenues' : 'app.eventFields.search')}
          />
          <SearchSelect
            value={here || state === 'pending' ? HERE : city}
            onChange={(value) => {
              if (value === HERE)
                return locate((point) => {
                  setHere(point);
                  setCity('');
                });
              setCity(value);
              setHere(null);
            }}
            options={[
              { value: '', label: t('app.eventFields.anywhere') },
              {
                value: HERE,
                label: t(
                  state === 'pending' ? 'app.eventFields.locating' : 'app.eventFields.nearby',
                ),
              },
              ...[...cities.values()]
                .map((item) => ({
                  value: item.key,
                  label: venueArea(item, foreignCountry(item, i18n.language)),
                }))
                .sort((a, b) => a.label.localeCompare(b.label, i18n.language)),
            ]}
            emptyLabel={t('app.eventFields.noCity')}
            inputProps={{
              'aria-label': t('app.eventFields.near'),
              disabled: state === 'pending',
            }}
          />
          {groups.length > 0 && (
            <FilterMenu
              label={t('app.dashboard.filters.menu') + (applied ? ' · ' + applied : '')}
              groups={groups}
              active={applied > 0}
              clearLabel={t('app.dashboard.filters.clear')}
              onClear={() => {
                setFilters({ ...empty, query });
                setRadius('');
              }}
            >
              {!view.venues && (
                <label className="event-explorer__date">
                  {t('app.eventFields.date')}
                  <input
                    className="app-field"
                    type="date"
                    value={date}
                    onChange={(e) => setFilters({ ...filters, date: e.target.value })}
                  />
                </label>
              )}
            </FilterMenu>
          )}
        </div>
        {state === 'unavailable' && (
          <p role="alert" className="app-field-error">
            {t('app.eventFields.locationFailed')}
          </p>
        )}
        <div className="event-explorer__count">
          <strong role="status">
            {t(view.venues ? 'app.eventFields.venueResults' : 'app.eventFields.results', { count })}
          </strong>
          {(point || Object.values(filters).some(Boolean)) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setFilters(empty);
                setCity('');
                setHere(null);
                setRadius('');
              }}
            >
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
            <ExplorerMap pins={pins} focus={pins.filter((pin) => pin.km <= 50)} />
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
                {venue.imageUrl && (
                  <img className="event-cover" src={venue.imageUrl} alt="" loading="lazy" />
                )}
                <span className="event-result__stamp event-result__store">
                  <Store size={25} aria-hidden />
                </span>
                <div className="event-result__details">
                  <div className="event-result__when">
                    <span>{venueArea(venue, foreignCountry(venue, i18n.language))}</span>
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
                      {event.venue} · {venueArea(event, foreignCountry(event, i18n.language))}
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
