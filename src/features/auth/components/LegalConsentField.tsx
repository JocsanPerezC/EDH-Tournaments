import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FieldError } from '@/components/ui/FieldError';
import i18n from '@/i18n';

type Consent = { checked: boolean; error?: string; onChange: (checked: boolean) => void };

function ConsentCheckbox({
  name,
  checked,
  error,
  onChange,
  children,
}: Consent & { name: string; children: ReactNode }) {
  return (
    <>
      <label>
        <input
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
        />
        <span>{children}</span>
      </label>
      <div aria-live="polite" className="auth-consent__error">
        <FieldError id={`${name}-error`} error={error} />
      </div>
    </>
  );
}

/** Aceptación de los términos y la privacidad, y edad mínima, al crear la cuenta. */
export function LegalConsentField({ legal, age }: { legal: Consent; age: Consent }) {
  return (
    <fieldset className="auth-consent">
      <legend className="sr-only">{i18n.t('app.legalConsent.title')}</legend>
      <ConsentCheckbox name="legalConsent" {...legal}>
        {i18n.t('app.auth.legalAgreement')}{' '}
        <Link to="/terms" target="_blank" rel="noreferrer" className="app-text-link">
          {i18n.t('app.auth.terms')}
        </Link>
        {i18n.t('app.auth.legalAgreementConnector')}
        <Link to="/privacy" target="_blank" rel="noreferrer" className="app-text-link">
          {i18n.t('app.auth.privacy')}
        </Link>
        {i18n.t('app.auth.legalAgreementSuffix')}
      </ConsentCheckbox>
      <ConsentCheckbox name="ageConsent" {...age}>
        {i18n.t('app.auth.ageAgreement')}
      </ConsentCheckbox>
    </fieldset>
  );
}
