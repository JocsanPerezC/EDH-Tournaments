import type { ReactNode } from 'react';
import { PageLine } from '@/components/layout/PageLine';
import type { EventSeries } from '@/domain/events';

/**
 * Título de una pantalla del evento: su nombre en el Resumen y en la página del jugador; en las
 * demás, el de la sección.
 */
export function EventLine({
  event,
  section,
  children,
}: {
  event: EventSeries;
  /** Sin ella, la pantalla es el propio evento. */
  section?: string;
  /** Botones de la pantalla. */
  children?: ReactNode;
}) {
  return (
    <PageLine
      title={
        section ? (
          <h1>
            {section}
            <span className="sr-only">: {event.name}</span>
          </h1>
        ) : (
          <h1>{event.name}</h1>
        )
      }
      side={children}
    />
  );
}
