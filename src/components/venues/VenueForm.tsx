import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { field, primary } from '@/components/ui/classes';
import { FieldError } from '@/components/ui/FieldError';
import { fieldErrorProps } from '@/components/ui/fieldA11y';
import { VenueLocation } from '@/components/venues/VenueLocation';
import { useEventLocation } from '@/components/venues/useEventLocation';
import {
  newVenueDraft,
  normalizedWebsite,
  validPhone,
  type Venue,
  type VenueDraft,
} from '@/domain/venues';

type Props = {
  initial?: Venue;
  canPublish?: boolean;
  onSave: (draft: VenueDraft) => Promise<void>;
  onCancel: () => void;
  busy: boolean;
};

type TextField = Exclude<keyof VenueDraft, 'isPublic' | 'latitude' | 'longitude'>;
const required = ['name', 'province', 'canton'] as const;

export function VenueForm({ initial, canPublish, onSave, onCancel, busy }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const gps = useEventLocation();
  const savingDisabled = busy || gps.state === 'pending';
  const [draft, setDraft] = useState<VenueDraft>(() => initial ?? newVenueDraft());
  const [submitted, setSubmitted] = useState(false);
  const patch = (values: Partial<VenueDraft>) => setDraft((prev) => ({ ...prev, ...values }));
  const website = normalizedWebsite(draft.website);
  const errors: Partial<Record<TextField, string>> = {};
  for (const key of required) {
    if (!draft[key].trim()) errors[key] = 'app.messages.required';
  }
  if (!validPhone(draft.phone)) errors.phone = 'app.venues.form.phoneError';
  if (website === null) errors.website = 'app.venues.form.websiteError';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (savingDisabled) return;
    setSubmitted(true);
    if (website === null || Object.keys(errors).length) {
      const form = event.currentTarget;
      requestAnimationFrame(() =>
        form.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    await onSave({
      ...(canPublish && { isPublic: draft.isPublic === true }),
      name: draft.name.trim(),
      province: draft.province.trim(),
      canton: draft.canton.trim(),
      district: draft.district.trim(),
      address: draft.address.trim(),
      phone: draft.phone.trim(),
      website,
      latitude: draft.latitude,
      longitude: draft.longitude,
    });
  }

  function input(key: TextField, maxLength: number, type = 'text') {
    const inputId = id + '-' + key;
    const error = submitted ? errors[key] : undefined;
    return (
      <div className="venue-field">
        <label htmlFor={inputId}>{t('app.venues.form.' + key)}</label>
        <input
          className={field}
          id={inputId}
          name={'venue-' + key}
          type={type}
          value={draft[key]}
          onChange={(e) => patch({ [key]: e.target.value })}
          required={required.some((k) => k === key)}
          maxLength={maxLength}
          disabled={busy}
          {...fieldErrorProps(inputId + '-error', error)}
        />
        <FieldError id={inputId + '-error'} error={error} />
      </div>
    );
  }

  return (
    <form className="venue-form" onSubmit={submit} noValidate autoComplete="off">
      {input('name', 120)}
      {canPublish && (
        <div className="venue-field">
          <label htmlFor={id + '-visibility'}>{t('app.venues.visibility')}</label>
          <select
            id={id + '-visibility'}
            className={field}
            value={draft.isPublic ? 'public' : 'private'}
            disabled={busy}
            aria-describedby={id + '-visibility-help'}
            onChange={(e) => patch({ isPublic: e.target.value === 'public' })}
          >
            <option value="private">{t('app.venues.private')}</option>
            <option value="public">{t('app.venues.public')}</option>
          </select>
          <p className="venue-hint" id={id + '-visibility-help'}>
            {t(draft.isPublic ? 'app.venues.publicHint' : 'app.venues.privateHint')}
          </p>
        </div>
      )}
      <div className="venue-form__row">
        {input('province', 80)}
        {input('canton', 80)}
        {input('district', 80)}
      </div>
      {input('address', 300)}
      <VenueLocation value={draft} onChange={patch} disabled={busy} gps={gps} />
      <div className="venue-form__row">
        {input('phone', 30, 'tel')}
        {input('website', 300, 'url')}
      </div>
      <div className="venue-form__notice">
        <Info size={18} aria-hidden />
        <p>
          {t(
            !canPublish
              ? 'app.venues.form.visible'
              : draft.isPublic
                ? 'app.venues.publicData'
                : 'app.venues.privateData',
          )}
          {initial && <strong> {t('app.venues.form.changes')}</strong>}
        </p>
      </div>
      <div className="venue-form__actions">
        <Button
          type="button"
          className="app-button app-button--secondary"
          variant="outline"
          onClick={onCancel}
          disabled={busy}
        >
          {t('app.common.cancel')}
        </Button>
        <Button
          type="submit"
          className={primary}
          disabled={savingDisabled}
          aria-busy={savingDisabled}
        >
          {t('app.venues.form.save')}
        </Button>
      </div>
    </form>
  );
}
