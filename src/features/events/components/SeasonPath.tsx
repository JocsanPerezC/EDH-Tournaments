import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, X } from 'lucide-react';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { Avatar } from '@/components/ui/Avatar';
import type { eventStandings } from '@/domain/eventStandings';
import { seasonPath, type EventDetail, type SeasonDate } from '@/domain/events';
import { centerStep } from '@/lib/centerStep';
import { supabaseConfigured } from '@/lib/supabase/client';

const captions = {
  played: undefined,
  upcoming: undefined,
  active: 'app.events.now',
  next: 'app.events.nextShort',
  cancelled: 'app.events.cancelled',
  missed: 'app.events.missed',
} as const;

/** Los mismos círculos de `RoundPath`: verde lo jugado, amarillo lo de ahora, punteado lo que falta. */
const steps = {
  played: 'done',
  active: 'now',
  next: 'now',
  upcoming: 'next',
  cancelled: 'off',
  missed: 'off',
} as const;

/** El camino del evento: un punto por fecha, con la foto de quien ganó cada una. */
export function SeasonPath({
  event,
  results,
  managing,
  format,
  datesLink,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  managing: boolean;
  format: (date: string) => string;
  /** La sección con todas las fechas, para quien organiza. */
  datesLink?: string;
}) {
  const { t, i18n } = useTranslation();
  const track = useRef<HTMLOListElement>(null);
  const path = seasonPath(event);
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const short = new Intl.DateTimeFormat(i18n.language, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });
  const current = path.findIndex((stop) => stop.state === 'active' || stop.state === 'next');

  // Al abrir se ve la fecha actual con las últimas a su izquierda, sin mover la página.
  useEffect(() => centerStep(track.current), [current, path.length]);

  if (!path.length) return null;

  const link = ({ state, tournament }: SeasonDate) => {
    if (!tournament) return undefined;
    if (managing) return '/tournaments/' + tournament.id + (state === 'played' ? '/standings' : '');
    return supabaseConfigured && tournament.isPublic ? '/t/' + tournament.publicSlug : undefined;
  };

  return (
    <section className="page-zone season">
      <h2 className="sr-only">{t('app.events.path')}</h2>
      <ol className="step-path" ref={track}>
        {path.map((stop) => {
          const { state, date, number, tournament } = stop;
          const winners = tournament ? results.winners.get(tournament.id) : undefined;
          const to = link(stop);
          const caption = winners?.length
            ? names.format(winners.map((player) => player.name))
            : captions[state] && t(captions[state]);
          const content = (
            <>
              <span className="step-path__dot" aria-hidden="true">
                {winners?.length ? (
                  <>
                    <Avatar
                      name={winners[0].name}
                      src={winners[0].avatarUrl}
                      className="step-path__face"
                    />
                    <Check className="step-path__seal" />
                  </>
                ) : state === 'cancelled' || state === 'missed' ? (
                  <X />
                ) : (
                  number
                )}
              </span>
              <span className="sr-only">
                {number ? t('app.events.edition', { number }) + '. ' : ''}
                {format(date)}.{' '}
                {winners?.length ? t('app.events.winner', { name: caption }) : caption}
              </span>
              <span className="step-path__label">
                <strong aria-hidden="true">
                  {caption || (number && t('app.events.dateShort', { number }))}
                </strong>
                <small aria-hidden="true">{short.format(new Date(date))}</small>
              </span>
            </>
          );
          return (
            <li
              key={date}
              className={'is-' + steps[state] + (steps[state] === 'now' ? ' is-selected' : '')}
              aria-current={state === 'active' || state === 'next' ? 'date' : undefined}
            >
              {to ? (
                <PublicTournamentLink to={to}>{content}</PublicTournamentLink>
              ) : (
                <div>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      {datesLink && (
        <Link className="events-link" to={datesLink}>
          {t('app.events.seeDates')}
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
