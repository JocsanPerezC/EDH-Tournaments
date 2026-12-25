import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { localDate } from '@/domain/events';
import { deviceZone } from '@/features/dashboard/homeAgenda';
import type { AgendaItem } from '@/features/dashboard/components/OrganizerHomeCards';

/** Siete días para ver de un vistazo cuándo hay juego, y debajo las fechas. */
export function Week({ agenda, shown }: { agenda: AgendaItem[]; shown: AgendaItem[] }) {
  const { t, i18n } = useTranslation();
  const [day, setDay] = useState<string>();
  const start = Date.parse(localDate(deviceZone));
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(start + index * 86400000).toISOString().slice(0, 10),
  );
  const label = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', ...options }).format(new Date(date));
  const selected = day && agenda.some((item) => item.date === day) ? day : undefined;
  const items = selected ? agenda.filter((item) => item.date === selected) : shown.slice(0, 5);
  return (
    <section className="app-panel home-week">
      <div className="events-heading">
        <h2>{t('app.organizerDashboard.week')}</h2>
        <Link className="events-link" to="/eventos">
          {t('app.events.mine')}
        </Link>
      </div>
      <div className="home-week__days" role="group" aria-label={t('app.organizerDashboard.week')}>
        {days.map((date, index) => {
          const count = agenda.filter((item) => item.date === date).length;
          return (
            <button
              key={date}
              type="button"
              disabled={!count}
              className={'home-week__day' + (index === 0 ? ' is-today' : '')}
              aria-pressed={selected === date}
              aria-label={
                label(date, { weekday: 'long', day: 'numeric', month: 'long' }) +
                '. ' +
                t('app.organizerDashboard.dayDates', { count })
              }
              onClick={() => setDay(selected === date ? undefined : date)}
            >
              <span>{label(date, { weekday: 'short' })}</span>
              <strong>{Number(date.slice(8))}</strong>
              <i className={count ? 'has-dates' : undefined} />
            </button>
          );
        })}
      </div>
      {items.length ? (
        <ul className="home-week__list">
          {items.map(({ event, date, time }) => (
            <li key={event.id + date}>
              <Link to={'/eventos/' + event.id}>
                <time dateTime={date}>
                  <span>{label(date, { month: 'short' })}</span>
                  <strong>{Number(date.slice(8))}</strong>
                </time>
                <span className="home-week__event">
                  <strong>{event.name}</strong>
                  <span>
                    {label(date, { weekday: 'long' })} · {time} · {event.venue}
                  </span>
                </span>
                {event.imageUrl && <img src={event.imageUrl} alt="" loading="lazy" />}
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('app.organizerDashboard.noMoreDates')}</p>
      )}
    </section>
  );
}
