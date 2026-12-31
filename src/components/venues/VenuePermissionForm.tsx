import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { field, primary } from '@/components/ui/classes';
import { showToast } from '@/components/ui/toast';
import { requestVenuePermission } from '@/data/venuePermissionRepository';
import type { SimilarVenue } from '@/domain/venues';

/** Pide permiso a quien administra una sede, con un mensaje opcional. */
export function VenuePermissionForm({
  venue,
  onBack,
  onSent,
}: {
  venue: SimilarVenue;
  onBack: () => void;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const message = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const name = venue.ownerName;
  // Reemplaza al formulario de la sede dentro del mismo diálogo: el foco pasa a este.
  useEffect(() => {
    if (message.current?.closest('[role=dialog]')) message.current.focus();
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailure('');
    const result = await requestVenuePermission(venue.id, message.current!.value.trim()).catch(
      () => 'failed' as const,
    );
    setBusy(false);
    if (result === 'sent' || result === 'pending' || result === 'accepted') {
      showToast(
        t(`app.venues.sharing.${result === 'sent' ? 'sent' : 'already.' + result}`, { name }),
      );
      return onSent();
    }
    const reasons = {
      failed: 'failed',
      limit: 'limit',
      not_found: 'gone',
      rejected: 'already.rejected',
    };
    setFailure(t(`app.venues.sharing.${reasons[result]}`, { name }));
  }

  return (
    <form className="venue-form" onSubmit={(event) => void send(event)}>
      <p>{t('app.venues.sharing.askHelp', { owner: name, venue: venue.name })}</p>
      <div className="venue-field">
        <label htmlFor={id}>{t('app.venues.sharing.message', { name })}</label>
        <textarea
          id={id}
          ref={message}
          name="venue-message"
          rows={3}
          maxLength={200}
          className={field}
          disabled={busy}
        />
      </div>
      {failure && (
        <p className="app-inline-error" role="alert">
          {failure}
        </p>
      )}
      <div className="venue-form__actions">
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--secondary"
          disabled={busy}
          onClick={onBack}
        >
          {t('app.venues.sharing.back')}
        </Button>
        <Button type="submit" className={primary} disabled={busy} aria-busy={busy}>
          {t('app.venues.sharing.send')}
        </Button>
      </div>
    </form>
  );
}
