import type { ReactNode } from 'react';
import { PageLine } from '@/components/layout/PageLine';
import type { EventSeries } from '@/domain/events';

/** El nombre del evento, igual en todas sus secciones. */
export function EventLine({
  event,
  section,
  status,
  children,
}: {
  event: EventSeries;
  /** Título de la sección; sin él, la pantalla es el propio evento. */
  section?: string;
  /** Solo si no es lo normal: en pausa, terminado o privado. */
  status?: ReactNode;
  /** Botones de la pantalla. */
  children?: ReactNode;
}) {
  return (
    <PageLine
      title={section ? <p className="page-line__name">{event.name}</p> : <h1>{event.name}</h1>}
      side={children}
    >
      {section && <h1 className="page-line__section">{section}</h1>}
      {status}
    </PageLine>
  );
}
