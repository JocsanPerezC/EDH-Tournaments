import type { ReactNode } from 'react';
import { PageLine } from '@/components/layout/PageLine';
import type { EventSeries } from '@/domain/events';

/**
 * El nombre del evento, igual en todas sus secciones: cuál está abierta ya lo marca el menú, así
 * que el título solo la dice para lectores de pantalla.
 */
export function EventLine({
  event,
  section,
  children,
}: {
  event: EventSeries;
  /** Título de la sección; sin él, la pantalla es el propio evento. */
  section?: string;
  /** Botones de la pantalla. */
  children?: ReactNode;
}) {
  return (
    <PageLine
      title={
        <h1>
          {event.name}
          {section && <span className="sr-only">: {section}</span>}
        </h1>
      }
      side={children}
    />
  );
}
