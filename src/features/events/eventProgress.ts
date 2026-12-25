import { useTranslation } from 'react-i18next';
import type { EventSeries } from '@/domain/events';

export function useEventDate() {
  const { i18n } = useTranslation();
  const formatter = new Intl.DateTimeFormat(i18n.language, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (date: string) => formatter.format(new Date(date));
}

export function useProgress(event: EventSeries) {
  const { t } = useTranslation();
  return event.target
    ? t('app.events.progress', { count: event.completed, target: event.target })
    : t('app.events.played', { count: event.completed });
}
