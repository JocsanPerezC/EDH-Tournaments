import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CalendarDays, MapPin, Store, Trophy } from 'lucide-react';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { FollowVenueButton } from '@/components/venues/FollowVenueButton';
import type { VenueFollows } from '@/components/venues/useVenueFollows';
import { foreignCountry } from '@/domain/countries';
import { eventTime, type EventSeries } from '@/domain/events';
import type { PublicTournament } from '@/domain/publicTournaments';
import { venueArea, type Venue } from '@/domain/venues';

/** Tarjeta de un resultado de Explorar: sello a la izquierda y datos a la derecha. */
function Result({
  to,
  image,
  stamp,
  when,
  km,
  name,
  place,
  next,
  tags = [],
  action,
}: {
  to: string;
  image?: string;
  stamp: ReactNode;
  when: string;
  /** Infinity si no se sabe. */
  km: number;
  name: string;
  place?: string;
  /** Próxima fecha, ya escrita. */
  next?: string;
  tags?: (string | false | null | undefined)[];
  /** Botón propio de la tarjeta: va fuera del enlace, sobre su última línea. */
  action?: ReactNode;
}) {
  const { i18n } = useTranslation();
  const distance = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'kilometer',
    maximumFractionDigits: 1,
  });
  const shown = tags.filter(Boolean);
  return (
    <li>
      <PublicTournamentLink className="event-result" to={to}>
        {image && <img className="event-cover" src={image} alt="" loading="lazy" />}
        {stamp}
        <div className="event-result__details">
          <div className="event-result__when">
            <span>{when}</span>
            {Number.isFinite(km) && <span>{distance.format(km)}</span>}
          </div>
          <h2>{name}</h2>
          {place && (
            <p>
              <MapPin size={16} aria-hidden />
              {place}
            </p>
          )}
          {next && (
            <p>
              <CalendarDays size={16} aria-hidden />
              {next}
            </p>
          )}
          {shown.length > 0 && (
            <div className="event-result__tags">
              {shown.map((tag) => (
                <span key={String(tag)}>{tag}</span>
              ))}
            </div>
          )}
        </div>
        <ArrowUpRight aria-hidden size={20} />
      </PublicTournamentLink>
      {action && <div className="event-result__action">{action}</div>}
    </li>
  );
}

const iconStamp = (icon: ReactNode) => (
  <span className="event-result__stamp event-result__store">{icon}</span>
);

/** Resultados con su título, si están separados en grupos. */
export function ResultGroup({ title, children }: { title?: string; children: ReactNode }) {
  const id = useId();
  const list = (
    <ul className="event-explorer__list" aria-labelledby={title ? id : undefined}>
      {children}
    </ul>
  );
  if (!title) return list;
  return (
    <section className="event-explorer__group">
      <h2 id={id}>{title}</h2>
      {list}
    </section>
  );
}

export function VenueResult({
  venue,
  km,
  next,
  follows,
}: {
  venue: Venue;
  km: number;
  next?: string;
  follows?: VenueFollows;
}) {
  const { t, i18n } = useTranslation();
  return (
    <Result
      to={'/s/' + venue.id}
      image={venue.imageUrl}
      stamp={iconStamp(<Store size={25} aria-hidden />)}
      when={venueArea(venue, foreignCountry(venue, i18n.language))}
      km={km}
      name={venue.name}
      place={[venue.district, venue.address].filter(Boolean).join(' · ')}
      next={next && t('app.venues.next', { date: next })}
      action={follows && <FollowVenueButton venue={venue} follows={follows} />}
    />
  );
}

export function EventResult({ event, next, km }: { event: EventSeries; next: string; km: number }) {
  const { t, i18n } = useTranslation();
  const date = new Date(next);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { ...options, timeZone: 'UTC' }).format(date);
  return (
    <Result
      to={'/e/' + event.id}
      image={event.imageUrl}
      stamp={
        <time className="event-result__stamp" dateTime={next}>
          <b>{part({ day: 'numeric' })}</b>
          {part({ month: 'short' })}
        </time>
      }
      when={part({ weekday: 'long' }) + ' · ' + eventTime(event, next)}
      km={km}
      name={event.name}
      place={event.venue + ' · ' + venueArea(event, foreignCountry(event, i18n.language))}
      tags={[
        event.format,
        event.maxBracket && t('app.tournamentRules.bracketLabel', { bracket: event.maxBracket }),
        event.price,
      ]}
    />
  );
}

export function TournamentResult({ tournament, km }: { tournament: PublicTournament; km: number }) {
  const { t, i18n } = useTranslation();
  const { place, maxBracket } = tournament;
  return (
    <Result
      to={'/t/' + tournament.publicSlug}
      image={tournament.imageUrl}
      stamp={iconStamp(<Trophy size={25} aria-hidden />)}
      when={
        !tournament.rounds
          ? t('app.playerDashboard.notStarted')
          : tournament.freeTables
            ? t('app.events.playing')
            : t('app.playerDashboard.progress', {
                current: tournament.rounds,
                total: tournament.plannedRounds,
              })
      }
      km={km}
      name={tournament.name}
      place={
        place ? place.name + ' · ' + venueArea(place, foreignCountry(place, i18n.language)) : ''
      }
      tags={[
        tournament.format,
        tournament.freeTables && t('app.freeTables.name'),
        maxBracket && t('app.tournamentRules.bracketLabel', { bracket: maxBracket }),
        t('app.eventFields.seats', { count: tournament.players, max: tournament.maxPlayers }),
      ]}
    />
  );
}
