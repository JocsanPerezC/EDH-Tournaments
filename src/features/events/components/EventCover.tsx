import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageCover, PageCoverImage } from '@/components/layout/PageCover';
import type { EventSeries } from '@/domain/events';
import { useEventDate, useSchedule } from '@/features/events/eventProgress';

/** Lo fijo del evento, dicho una sola vez: el cartel, cuándo se juega y cómo es cada torneo. */
export function EventCover({
  event,
  children,
}: {
  event: EventSeries;
  /** El estado o la visibilidad, solo si no son los normales. */
  children?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const format = useEventDate();
  const { days, frequency } = useSchedule(event);
  const when = days ? `${days}, ${frequency.toLocaleLowerCase(i18n.language)}` : frequency;
  return (
    <PageCover
      image={
        event.imageUrl && (
          <PageCoverImage
            src={event.imageUrl}
            alt={t('app.events.imageAlt', { name: event.name })}
          />
        )
      }
    >
      <div className="event-facts-line">
        <div className="event-facts-line__tags">{children}</div>
        <strong className="events-weekdays">
          {when} · {event.startTime}
        </strong>
        <span>
          {event.format} ·{' '}
          {t('app.events.capacity', { count: event.plannedRounds, players: event.maxPlayers })}
          {event.price ? ' · ' + event.price : ''}
        </span>
        {event.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
          <span>{t('app.events.zone', { zone: event.timeZone.replaceAll('_', ' ') })}</span>
        )}
        {event.endsOn && <span>{t('app.events.until', { date: format(event.endsOn) })}</span>}
      </div>
    </PageCover>
  );
}
