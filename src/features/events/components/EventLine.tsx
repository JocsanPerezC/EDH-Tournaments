import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLine } from '@/components/layout/PageLine';
import type { EventSeries } from '@/domain/events';

/** El nombre del evento y cuántas fechas van, igual en todas sus secciones. */
export function EventLine({
  event,
  section,
  status,
  children,
}: {
  event: EventSeries;
  /** Título de la sección; sin él, la pantalla es el propio evento. */
  section?: string;
  status?: ReactNode;
  /** Botones de la pantalla. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { completed: count, target } = event;
  return (
    <PageLine
      title={section ? <p className="page-line__name">{event.name}</p> : <h1>{event.name}</h1>}
      side={children}
    >
      {section && <h1 className="page-line__section">{section}</h1>}
      <span>
        {target
          ? t('app.events.datesOf', { count, target })
          : t('app.events.datesPlayed', { count })}
      </span>
      {status}
    </PageLine>
  );
}
