import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/modal';
import { VenueForm } from '@/components/venues/VenueForm';
import { saveVenue } from '@/data/venueRepository';
import type { Venue, VenueDraft } from '@/domain/venues';

type Props = {
  initial?: Venue;
  venues?: Venue[];
  canPublish: boolean;
  onClose: () => void;
  onSaved: (venue: Venue) => void;
};

export function VenueDialog({ initial, venues, canPublish, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  async function submit(draft: VenueDraft) {
    if (busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      onSaved(await saveVenue(draft, initial?.id));
    } catch (error) {
      setFailure(
        error instanceof Error && error.message === 'venue_hidden'
          ? 'app.venues.hiddenByAdmin'
          : 'app.venues.saveFailed',
      );
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t(initial ? 'app.venues.edit' : 'app.venues.add')}
      onClose={() => {
        if (!busy) onClose();
      }}
      dialogClassName="venue-dialog"
    >
      <VenueForm
        initial={initial}
        venues={venues}
        canPublish={canPublish}
        onSave={submit}
        onCancel={onClose}
        busy={busy}
      />
      {failure && (
        <p className="app-inline-error" role="alert">
          {t(failure)}
        </p>
      )}
    </Modal>
  );
}
