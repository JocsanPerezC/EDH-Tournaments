import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/modal';
import { VenueForm } from '@/components/venues/VenueForm';
import { VenuePermissionForm } from '@/components/venues/VenuePermissionForm';
import type { ImageChange } from '@/components/ui/ImageField';
import { showToast } from '@/components/ui/toast';
import { saveVenue, setVenueImage } from '@/data/venueRepository';
import { maxVenuesPerOrganizer } from '@/domain/tournamentLimits';
import type { SimilarVenue, Venue, VenueDraft } from '@/domain/venues';

type Props = {
  initial?: Venue;
  venues?: Venue[];
  canPublish: boolean;
  onClose: () => void;
  onSaved: (venue: Venue) => void;
  /** Se pidió permiso para una que ya existe, en vez de crearla. */
  onRequested?: () => void;
};

export function VenueDialog({ initial, venues, canPublish, onClose, onSaved, onRequested }: Props) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [asking, setAsking] = useState<SimilarVenue>();
  async function submit(draft: VenueDraft, image?: ImageChange) {
    if (busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const saved = await saveVenue(draft, initial?.id);
      let imageUrl = initial?.imageUrl;
      // La sede ya quedó guardada: si falla la foto se avisa sin perder los cambios.
      if (image !== undefined)
        try {
          imageUrl = await setVenueImage(saved.id, image);
        } catch {
          showToast(t('app.venues.imageFailed'), true);
        }
      onSaved({ ...saved, imageUrl });
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      setFailure(
        reason === 'venue_hidden'
          ? 'app.venues.hiddenByAdmin'
          : reason === 'venue_limit'
            ? 'app.venues.limitReached'
            : 'app.venues.saveFailed',
      );
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t(asking ? 'app.venues.sharing.ask' : initial ? 'app.venues.edit' : 'app.venues.add')}
      onClose={() => {
        if (!busy) onClose();
      }}
      dialogClassName="venue-dialog"
    >
      {/* Oculto, y no desmontado: al volver sigue lo que ya se escribió. */}
      <div hidden={Boolean(asking)}>
        <VenueForm
          initial={initial}
          venues={venues}
          canPublish={canPublish}
          onSave={submit}
          onCancel={onClose}
          onAskPermission={initial || !canPublish ? undefined : setAsking}
          busy={busy}
        />
      </div>
      {asking && (
        <VenuePermissionForm
          venue={asking}
          onBack={() => setAsking(undefined)}
          onSent={() => {
            onRequested?.();
            onClose();
          }}
        />
      )}
      {failure && (
        <p className="app-inline-error" role="alert">
          {t(failure, { count: maxVenuesPerOrganizer })}
        </p>
      )}
    </Modal>
  );
}
