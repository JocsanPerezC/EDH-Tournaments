import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { field } from '@/components/ui/classes';

/** Enlace de Magic Companion de un torneo. El formulario lo lee como `companionUrl`. */
export function CompanionField({
  initial,
  inEvent = false,
  error,
  disabled,
  onInput,
}: {
  initial?: string;
  /** El torneo es de un evento: sin enlace propio usa el del evento. */
  inEvent?: boolean;
  error: boolean;
  disabled?: boolean;
  onInput: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <label>
      {t('app.companion.label')}
      <input
        type="text"
        inputMode="url"
        name="companionUrl"
        maxLength={300}
        defaultValue={initial}
        disabled={disabled}
        placeholder="https://magic.wizards.com/…"
        className={field}
        aria-invalid={error}
        aria-describedby={error ? id : undefined}
        onInput={onInput}
      />
      {inEvent && <span className="venue-hint">{t('app.companion.eventHelp')}</span>}
      {error && (
        <span id={id} className="app-field-error">
          {t('app.companion.error')}
        </span>
      )}
    </label>
  );
}
