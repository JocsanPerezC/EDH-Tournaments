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
      <label className="flex min-h-11 cursor-pointer items-start gap-3 p-3 text-sm leading-5 text-foreground">
        <input
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
          className="mt-1 size-4 accent-primary"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
        />
        <span>{children}</span>
      </label>
      <div aria-live="polite" className="auth-consent__error px-3">
        <FieldError id={`${name}-error`} error={error} />
      </div>
    </>
  );
}

/** Aceptación de los términos y la privacidad, y edad mínima, al crear la cuenta. */
export function LegalConsentField({ legal, age }: { legal: Consent; age: Consent }) {
  return (
    <fieldset
      className={`auth-consent rounded-2xl border bg-secondary/40 ${legal.error || age.error ? 'border-danger-text' : 'border-border'}`}
    >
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
