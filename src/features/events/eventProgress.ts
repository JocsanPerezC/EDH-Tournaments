import { useTranslation } from 'react-i18next';
import type { EventSeries } from '@/domain/events';
import { publicAppUrl } from '@/lib/publicUrl';
import { supabaseConfigured } from '@/lib/supabase/client';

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

/** Días de juego y frecuencia en palabras; `days` queda vacío si se repite cada mes. */
export function useSchedule(event: EventSeries) {
  const { t, i18n } = useTranslation();
  // La semana empieza el lunes, como en el formulario.
  const names = [...event.weekdays]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((day) =>
      new Date(Date.UTC(2023, 0, day + 1)).toLocaleDateString(i18n.language, {
        weekday: 'long',
        timeZone: 'UTC',
      }),
    );
  return {
    days: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(names),
    frequency: t('app.eventFields.' + event.frequency),
  };
}

/** Enlace para compartir; un evento privado o la demo no tienen. */
export const eventLink = (event: EventSeries) =>
  event.visibility !== 'private' && supabaseConfigured
    ? { url: publicAppUrl('/e/' + event.id), title: event.name }
    : undefined;
