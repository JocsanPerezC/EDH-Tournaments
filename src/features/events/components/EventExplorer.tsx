import { useId, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
import { useNextDate } from '@/components/venues/useNextDate';
import type { VenueFollows } from '@/components/venues/useVenueFollows';
import { useEventLocation, type EventLocation } from '@/components/venues/useEventLocation';
import { countryName, countryOf, foreignCountry, homeCountry } from '@/domain/countries';
import type { PublicTournament } from '@/domain/publicTournaments';
import { cityKey, distanceKm, knownCities, plainText } from '@/domain/places';
import { venueArea, type Venue } from '@/domain/venues';
import {
  EventResult,
  ResultGroup,
  TournamentResult,
  VenueResult,
} from '@/features/events/components/ExplorerResults';
import { ExplorerViews, type ExplorerTab } from '@/features/events/components/ExplorerViews';

const empty = { query: '', format: '', date: '', bracket: '' };
// Infinity - Infinity no es un orden: dos lugares sin punto empatan.
const compare = (a: number, b: number) => (a === b ? 0 : a - b);
/** Opción de la lista de lugares que usa la ubicación del dispositivo. */
const HERE = ':here';
const RADII = ['10', '25', '50', '100'];

/** Textos de cada pestaña: buscador, total, sin coincidencias y sin nada publicado. */
const texts = {
  events: ['search', 'results', 'noMatches', 'empty'],
  tournaments: ['searchTournaments', 'tournamentResults', 'noTournaments', 'emptyTournaments'],
  venues: ['searchVenues', 'venueResults', 'noVenues', 'emptyVenues'],
} as const;

/** Cómo se llama lo que no es de las sedes que sigue el jugador, debajo de lo suyo. */
const otherTitles = { events: 'otherEvents', tournaments: 'otherTournaments' } as const;

/** Un resultado y si es de una sede que sigue el jugador. */
type Found = { followed: boolean; card: ReactNode };

/**
 * Buscador del jugador. Sedes y torneos solo tienen pestaña si la base ya los publica. Con
 * `follows`, los eventos y torneos de las sedes que sigue salen primero.
 */
export function EventExplorer({
  events,
  venues,
  tournaments,
  follows,
}: {
  events: EventSeries[];
  venues?: Venue[];
  tournaments?: PublicTournament[];
  follows?: VenueFollows;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [params] = useSearchParams();
  const tabs: ExplorerTab[] = ['events'];
  if (tournaments) tabs.push('tournaments');
  if (venues) tabs.push('venues');
  const tab = tabs.find((key) => key === params.get('tab')) ?? 'events';
  const [searchKey, resultsKey, noMatchesKey, emptyKey] = texts[tab];
  const [allFilters, setAllFilters] = useState({
    events: empty,
    tournaments: empty,
    venues: empty,
  });
  const filters = allFilters[tab];
  const setFilters = (next: typeof empty) => setAllFilters({ ...allFilters, [tab]: next });
  // El lugar elegido vale para todas las pestañas: una ciudad o la ubicación del dispositivo.
  const [city, setCity] = useState('');
  const [here, setHere] = useState<EventLocation | null>(null);
  const [radius, setRadius] = useState('');
  const [onlyFollowed, setOnlyFollowed] = useState(false);
  const nextDate = useNextDate();
  const { locate, state } = useEventLocation();
  const { query, date, format, bracket } = filters;
  const published = events.filter(
    (event) => event.visibility === 'public' && eventStatus(event) === 'active',
  );
  const visible = tab === 'events' ? published : [];
  const open = (tab === 'tournaments' && tournaments) || [];
  const directory = venues?.filter((v) => v.isPublic) ?? [];
  const followed = new Set(follows?.venues.map((venue) => venue.id));
  const isFollowed = (id?: string | null) => Boolean(id && followed.has(id));
  const canFilterFollowed = tab === 'venues' && (followed.size > 0 || onlyFollowed);
  const places =
    tab !== 'venues'
      ? []
      : onlyFollowed
        ? directory.filter((venue) => isFollowed(venue.id))
        : directory;
  // Las coordenadas de una sede privada no se usan aunque llegaran.
  const cities = knownCities([...directory, ...published.filter((e) => e.venuePublic !== false)]);
  const point = here ?? cities.get(city) ?? null;
  /** Sin punto público se ordena por el centro de su ciudad, pero no se muestra la distancia. */
  const distances = (place: Venue | EventSeries | null) => {
    // Un torneo sin sede pública no tiene lugar: con uno elegido, va al final.
    if (!place) return { km: Infinity, order: point ? Infinity : 0 };
    const hidden = 'venue' in place && place.venuePublic === false;
    const km = hidden ? Infinity : distanceKm(point, place);
    const order = Number.isFinite(km) ? km : distanceKm(point, cities.get(cityKey(place))) + 0.001;
    // Sin elegir un lugar, primero lo del propio país.
    return { km, order: point ? order : Number(countryOf(place) !== homeCountry()) };
  };
  const inRadius = ({ order }: { order: number }) => !point || !radius || order <= Number(radius);
  const matchesQuery = (place: Venue | EventSeries | null, name = '') => {
    if (!query) return true;
    const fields = [name];
    if (place)
      fields.push(
        place.name,
        place.canton,
        place.province,
        countryName(countryOf(place), i18n.language),
      );
    if (place && 'venue' in place) fields.push(place.venue);
    if (place && (!('venue' in place) || place.venuePublic !== false))
      fields.push(place.district ?? '', place.address);
    return plainText(fields.join(' ')).includes(plainText(query));
  };
  const venueMatches = places
    .filter((venue) => matchesQuery(venue))
    .map((venue) => ({ venue, ...distances(venue) }))
    .filter(inRadius)
    .sort(
      (a, b) =>
        compare(a.order, b.order) || a.venue.name.localeCompare(b.venue.name, i18n.language),
    );
  const tournamentMatches = open
    .filter(
      (tournament) =>
        matchesQuery(tournament.place, tournament.name) &&
        (!format || tournament.format === format) &&
        (!bracket || Number(bracket) === tournament.maxBracket),
    )
    .map((tournament) => ({ tournament, ...distances(tournament.place) }))
    .filter(inRadius)
    .sort(
      (a, b) =>
        compare(a.order, b.order) || b.tournament.createdAt.localeCompare(a.tournament.createdAt),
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

  const formats = [...new Set([...visible, ...open].map((item) => item.format))].sort((a, b) =>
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
  // El formato solo aparece si hay más de uno.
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
  if (tab !== 'venues')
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
  const found: Found[] = [
    ...venueMatches.map(({ venue, km }) => ({
      followed: false, // Todas juntas: si cambiara de grupo, la tarjeta se movería al tocar Seguir.
      card: (
        <VenueResult
          key={venue.id}
          venue={venue}
          km={km}
          next={nextDate(published.filter((event) => event.venueId === venue.id))}
          follows={follows}
        />
      ),
    })),
    ...tournamentMatches.map(({ tournament, km }) => ({
      followed: isFollowed(tournament.place?.id),
      card: <TournamentResult key={tournament.id} tournament={tournament} km={km} />,
    })),
    ...matches.map(({ event, next, km }) => ({
      followed: isFollowed(event.venueId),
      card: <EventResult key={event.id} event={event} next={next} km={km} />,
    })),
  ];
  const count = found.length;
  const [mine, others] = [true, false].map((value) =>
    found.filter((item) => item.followed === value).map((item) => item.card),
  );
  const othersTitle = mine.length > 0 && tab !== 'venues' ? otherTitles[tab] : undefined;

  return (
    <div className="event-explorer">
      <ExplorerViews id={id} tabs={tabs} tab={tab} />
      <div
        className="event-explorer__panel"
        id={id}
        role={tabs.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={tabs.length > 1 ? id + '-' + tab : undefined}
      >
        <p className="event-explorer__about">
          {t('app.eventFields.about.' + tab)}
          {tab === 'venues' && follows && ' ' + t('app.eventFields.about.follow')}
        </p>
        <div className="event-explorer__filters">
          <SearchField
            value={query}
            onChange={(query) => setFilters({ ...filters, query })}
            label={t('app.eventFields.' + searchKey)}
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
              {tab === 'events' && (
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
          <strong role="status">{t('app.eventFields.' + resultsKey, { count })}</strong>
          <div className="event-explorer__tools">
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
            {canFilterFollowed && (
              <button
                type="button"
                className="app-button app-button--secondary follow-button"
                aria-pressed={onlyFollowed}
                onClick={() => setOnlyFollowed(!onlyFollowed)}
              >
                {onlyFollowed && <Check size={17} aria-hidden="true" />}
                {t('app.eventFields.onlyFollowed')}
              </button>
            )}
          </div>
        </div>
        {!count && (
          <p className="app-panel">
            {t(
              'app.eventFields.' +
                (canFilterFollowed && !followed.size
                  ? 'noneFollowed'
                  : visible.length + open.length + places.length
                    ? noMatchesKey
                    : emptyKey),
            )}
          </p>
        )}
        {mine.length > 0 && (
          <ResultGroup title={t('app.eventFields.fromFollowed')}>{mine}</ResultGroup>
        )}
        {others.length > 0 && (
          <ResultGroup title={othersTitle && t('app.eventFields.' + othersTitle)}>
            {others}
          </ResultGroup>
        )}
      </div>
    </div>
  );
}
