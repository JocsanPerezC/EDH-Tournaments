import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import type { EventSeries } from '@/domain/events';

const tones = ['sky', 'violet', 'mint', 'butter', 'rose'] as const;
/** Sin imagen, cada formato conserva siempre el mismo color. */
const formatTone = (format: string) =>
  tones[
    [...format.trim().toLocaleLowerCase()].reduce((sum, c) => sum + c.charCodeAt(0), 0) %
      tones.length
  ];

/** Portada del evento: su cartel de fondo, o una generada con el formato, y su nombre al pie. */
export function EventHero({
  event,
  back,
  actions,
  status,
}: {
  event: EventSeries;
  /** `narrowOnly`: en computadora ya está en el sidebar. */
  back?: { to: string; label: string; narrowOnly?: boolean };
  actions: ReactNode;
  status: ReactNode;
}) {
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
        <div className="event-hero__bar">
          {back && (
            <Link
              className={
                'app-button app-button--secondary' + (back.narrowOnly ? ' is-narrow-only' : '')
              }
              to={back.to}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {back.label}
            </Link>
          )}
          <div className="event-hero__actions">{actions}</div>
        </div>
      </div>
      <div className="event-hero__plate">
        <div className="events-actions">{status}</div>
        <h1>{event.name}</h1>
        <p>
          {event.format} ·{' '}
          {t('app.events.capacity', { count: event.plannedRounds, players: event.maxPlayers })}
          {event.price ? ' · ' + event.price : ''}
        </p>
      </div>
    </section>
  );
}
