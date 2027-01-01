import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { eventNavigation } from '@/components/layout/eventNavigation';
import { PageLine } from '@/components/layout/PageLine';
import { SectionTabs } from '@/components/layout/SectionTabs';
import type { EventSeries } from '@/domain/events';

/** Franja de un evento: su nombre y, para quien lo organiza, sus secciones. */
export function EventLine({
  event,
  managing = false,
  section,
  children,
}: {
  event: Pick<EventSeries, 'id' | 'name'>;
  /** Lo ve quien lo organiza: lleva las pestañas de sus secciones. */
  managing?: boolean;
  /** La sección abierta, para el título accesible; a la vista la marca su pestaña. */
  section?: string;
  /** Botones de la pantalla. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <PageLine
      title={
        <h1>
          {event.name}
          {section && <span className="sr-only">: {section}</span>}
        </h1>
      }
      tabs={
        managing && (
          <SectionTabs label={t('app.shell.eventNavigation')} items={eventNavigation(event.id)} />
        )
      }
      side={children}
    />
  );
}
