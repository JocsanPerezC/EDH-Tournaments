import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { field, primary } from '@/components/ui/classes';
import { FieldError } from '@/components/ui/FieldError';
import { fieldErrorProps } from '@/components/ui/fieldA11y';
import { Modal } from '@/components/ui/modal';
import { updateEventTexts, type AdminEvent } from '@/data/adminRepository';
import i18n from '@/i18n';

/** Corrige los textos de un evento ajeno. Lo que afecta el juego lo cambia solo su organizador. */
export function AdminEventEdit({
  event,
  onClose,
  onSaved,
}: {
  event: AdminEvent;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [failed, setFailed] = useState(false);

  async function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault();
    if (busy) return;
    const form = submitted.currentTarget;
    const values = new FormData(form);
    const text = (key: string) => String(values.get(key) ?? '').trim();
    if (!text('name')) {
      setNameError('app.messages.required');
      form.querySelector<HTMLInputElement>('[name="name"]')?.focus();
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await updateEventTexts(event.id, {
        name: text('name'),
        information: text('information'),
        price: text('price'),
      });
      onSaved(text('name'));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={i18n.t('app.admin.events.edit')}
      description={i18n.t('app.admin.events.editHelp')}
      onClose={() => {
        if (!busy) onClose();
      }}
      dialogClassName="venue-dialog"
    >
      <form className="venue-form" noValidate onSubmit={(e) => void submit(e)}>
        <div className="venue-field">
          <label htmlFor={`${id}-name`}>{i18n.t('app.eventFields.name')}</label>
          <input
            id={`${id}-name`}
            name="name"
            className={field}
            maxLength={100}
            required
            disabled={busy}
            defaultValue={event.name}
            onInput={() => setNameError(undefined)}
            {...fieldErrorProps(`${id}-name-error`, nameError)}
          />
          <FieldError id={`${id}-name-error`} error={nameError} />
        </div>
        <div className="venue-field">
          <label htmlFor={`${id}-information`}>{i18n.t('app.eventFields.description')}</label>
          <textarea
            id={`${id}-information`}
            name="information"
            className={field}
            rows={5}
            maxLength={2000}
            disabled={busy}
            defaultValue={event.information}
          />
        </div>
        <div className="venue-field">
          <label htmlFor={`${id}-price`}>{i18n.t('app.eventFields.price')}</label>
          <input
            id={`${id}-price`}
            name="price"
            className={field}
            maxLength={50}
            disabled={busy}
            defaultValue={event.price}
          />
        </div>
        {failed && (
          <p className="app-inline-error" role="alert">
            {i18n.t('app.admin.events.editFailed')}
          </p>
        )}
        <div className="venue-form__actions">
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            disabled={busy}
            onClick={onClose}
          >
            {i18n.t('app.common.cancel')}
          </Button>
          <Button type="submit" className={primary} disabled={busy} aria-busy={busy}>
            {i18n.t('app.common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
