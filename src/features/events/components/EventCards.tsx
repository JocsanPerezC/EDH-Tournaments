import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CalendarDays } from 'lucide-react';
import { primary } from '@/components/ui/classes';
import { eventStatus, eventTime, upcomingDates, type EventSeries } from '@/domain/events';
import { useEventDate, useProgress } from '@/features/events/eventProgress';
import { supabaseConfigured } from '@/lib/supabase/client';

export function EventState({ state }: { state: string }) {
  const { t } = useTranslation();
  return <span className={'events-state is-' + state}>{t('app.events.' + state)}</span>;
}

function Progress({ event }: { event: EventSeries }) {
  return <span>{useProgress(event)}</span>;
}

export function EventCards({ events }: { events: EventSeries[] }) {
  const { t } = useTranslation();
  const format = useEventDate();
  if (!events.length)
    return (
      <section className="app-panel events-empty">
        <CalendarDays aria-hidden size={42} />
        <h2>{t('app.events.noEvents')}</h2>
        <p>{t('app.events.intro')}</p>
        {supabaseConfigured && (
          <Link className={`${primary} is-narrow-only`} to="/eventos/nuevo">
            {t('app.eventFields.create')}
          </Link>
        )}
      </section>
    );
  const cards = events
    .map((event) => ({ event, next: upcomingDates(event, 1)[0] }))
    .sort((a, b) => (a.next ?? 'z').localeCompare(b.next ?? 'z'));
  return (
    <ul className="events-cards">
      {cards.map(({ event, next }) => (
        <li key={event.id}>
          <Link className="app-panel events-card" to={'/eventos/' + event.id}>
            {event.imageUrl && (
              <img className="event-cover" src={event.imageUrl} alt="" loading="lazy" />
            )}
            <div className="events-heading">
              <EventState state={eventStatus(event)} />
              <ArrowUpRight aria-hidden />
            </div>
            <h2>{event.name}</h2>
            <p>
              {event.venue} · {event.format}
            </p>
            <strong>
              <CalendarDays size={18} aria-hidden />
              {next ? format(next) + ' · ' + eventTime(event, next) : t('app.events.noDates')}
            </strong>
            <Progress event={event} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
