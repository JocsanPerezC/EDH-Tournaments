import { useTranslation } from 'react-i18next';
import { eventAgenda, type EventSeries } from '@/domain/events';

/** Da la fecha más próxima de varios eventos como texto («viernes, 1 ene · 18:00»), si hay. */
export function useNextDate() {
  const { i18n } = useTranslation();
  const day = new Intl.DateTimeFormat(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return (events: EventSeries[]) => {
    const [next] = eventAgenda(events);
    return next && day.format(new Date(next.date)) + ' · ' + next.time;
  };
}
