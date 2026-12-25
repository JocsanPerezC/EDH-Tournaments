import { Link } from 'react-router-dom';
import { FieldError } from '@/components/ui/FieldError';
import i18n from '@/i18n';

/** Aceptación de los términos y la privacidad al crear la cuenta. */
export function LegalConsentField({
  accepted,
  error,
  onChange,
}: {
  accepted: boolean;
  error?: string;
  onChange: (accepted: boolean) => void;
}) {
  return (
    <fieldset
      className={`auth-consent rounded-2xl border ${error ? 'border-danger-text bg-secondary/40' : 'border-border bg-secondary/40'}`}
    >
      <legend className="sr-only">{i18n.t('app.legalConsent.title')}</legend>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 p-3 text-sm leading-5 text-foreground">
        <input
          name="legalConsent"
          checked={accepted}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
          className="mt-1 size-4 accent-primary"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'legalConsent-error' : undefined}
        />
        <span>
          {i18n.t('app.auth.legalAgreement')}{' '}
          <Link to="/terms" target="_blank" rel="noreferrer" className="app-text-link">
            {i18n.t('app.auth.terms')}
          </Link>
          {i18n.t('app.auth.legalAgreementConnector')}
          <Link to="/privacy" target="_blank" rel="noreferrer" className="app-text-link">
            {i18n.t('app.auth.privacy')}
          </Link>
          {i18n.t('app.auth.legalAgreementSuffix')}
        </span>
      </label>
      <div aria-live="polite">
        <FieldError id="legalConsent-error" error={error} />
      </div>
    </fieldset>
  );
}
