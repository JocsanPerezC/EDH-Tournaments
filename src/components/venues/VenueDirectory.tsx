import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { TicketGridSkeleton } from '@/components/feedback/Skeleton';
import { useVenues } from '@/components/venues/useVenues';
import type { Venue } from '@/domain/venues';

type Directory = {
  venues: Venue[] | null;
  canPublish: boolean;
  update: (venue: Venue) => void;
  remove: (id: string) => void;
  /** Vuelve a leerlas: al dejar una sede ajena puede quedar una copia propia. */
  reload: () => void;
};

type Props = {
  /** De quién son las sedes, cuando la administración edita algo de otra cuenta. */
  ownerId?: string;
  children: (directory: Directory) => ReactNode;
};

export function VenueDirectory({ ownerId, children }: Props) {
  const { t } = useTranslation();
  const { venues, canPublish, failed, retry, update, remove } = useVenues(ownerId);
  if (failed)
    return (
      <div className="events-actions">
        <p className="app-inline-error" role="alert">
          {t('app.venues.loadFailed')}
        </p>
        <RefreshButton onClick={retry} />
      </div>
    );
  if (venues === undefined) return <TicketGridSkeleton count={2} label={t('app.common.loading')} />;
  return children({ venues, canPublish, update, remove, reload: retry });
}
