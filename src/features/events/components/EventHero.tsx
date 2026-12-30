import { useTranslation } from 'react-i18next';
import type { EventSeries } from '@/domain/events';

const tones = ['sky', 'violet', 'mint', 'butter', 'rose'] as const;
/** Sin imagen, cada formato conserva siempre el mismo color. */
const formatTone = (format: string) =>
  tones[
    [...format.trim().toLocaleLowerCase()].reduce((sum, c) => sum + c.charCodeAt(0), 0) %
      tones.length
  ];

/** Portada del evento: su cartel, o una generada con el formato. El nombre va en `EventLine`. */
export function EventHero({ event }: { event: EventSeries }) {
  const { t } = useTranslation();
  return (
    <section className={'event-hero is-' + formatTone(event.format)}>
      <div className="event-hero__window">
        {event.imageUrl ? (
          <a className="event-hero__art" href={event.imageUrl} target="_blank" rel="noreferrer">
            <img src={event.imageUrl} alt={t('app.events.imageAlt', { name: event.name })} />
          </a>
        ) : (
          <div className="event-hero__art is-generated" aria-hidden="true">
            <span>{event.format}</span>
          </div>
        )}
      </div>
      <div className="event-hero__plate">
        <p>
          {event.format} ·{' '}
          {t('app.events.capacity', { count: event.plannedRounds, players: event.maxPlayers })}
          {event.price ? ' · ' + event.price : ''}
        </p>
      </div>
    </section>
  );
}
