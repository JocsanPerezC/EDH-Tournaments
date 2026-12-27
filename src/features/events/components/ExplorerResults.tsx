import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, MapPin, Store, Trophy } from 'lucide-react';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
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
  tags = [],
}: {
  to: string;
  image?: string;
  stamp: ReactNode;
  when: string;
  /** Infinity si no se sabe. */
  km: number;
  name: string;
  place?: string;
  tags?: (string | false | null | undefined)[];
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
    </li>
  );
}

const iconStamp = (icon: ReactNode) => (
  <span className="event-result__stamp event-result__store">{icon}</span>
);

export function VenueResult({ venue, km }: { venue: Venue; km: number }) {
  const { i18n } = useTranslation();
  return (
    <Result
      to={'/s/' + venue.id}
      image={venue.imageUrl}
      stamp={iconStamp(<Store size={25} aria-hidden />)}
      when={venueArea(venue, foreignCountry(venue, i18n.language))}
      km={km}
      name={venue.name}
      place={[venue.district, venue.address].filter(Boolean).join(' · ')}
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
        tournament.rounds
          ? t('app.playerDashboard.progress', {
              current: tournament.rounds,
              total: tournament.plannedRounds,
            })
          : t('app.playerDashboard.notStarted')
      }
      km={km}
      name={tournament.name}
      place={
        place ? place.name + ' · ' + venueArea(place, foreignCountry(place, i18n.language)) : ''
      }
      tags={[
        tournament.format,
        maxBracket && t('app.tournamentRules.bracketLabel', { bracket: maxBracket }),
        t('app.eventFields.seats', { count: tournament.players, max: tournament.maxPlayers }),
      ]}
    />
  );
}
