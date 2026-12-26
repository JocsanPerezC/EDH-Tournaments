import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/state/AuthContext';
import { consentErrors } from '@/lib/account/authValidation';
import { LegalConsentField } from '@/features/auth/components/LegalConsentField';
import { invitationReturnPath } from '@/lib/account/invitationReturnPath';
import { Button } from '@/components/ui/button';
import i18n from '@/i18n';

import { Layout } from '@/components/layout/Layout';
import { panel, primary } from '@/components/ui/classes';

export function LegalConsent() {
  const { user, requiresLegalConsent, acceptLegalConsent } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [legalConsent, setLegalConsent] = useState(false);
  const [ageConsent, setAgeConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const missing = consentErrors({ legalConsent, ageConsent });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const destination = invitationReturnPath(searchParams.get('next')) ?? '/dashboard';
  if (!user || !requiresLegalConsent) return <Navigate to={destination} replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setError('');
    if (missing.legalConsent || missing.ageConsent) return;
    setBusy(true);
    try {
      await acceptLegalConsent();
      navigate(destination, { replace: true });
    } catch {
      setError(i18n.t('app.legalConsent.saveFailed'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Layout>
      <div className="mx-auto max-w-md">
        <section className={`${panel} space-y-4`}>
          <h1 className="text-2xl font-black">{i18n.t('app.legalConsent.title')}</h1>
          <p className="text-sm text-muted-foreground">{i18n.t('app.legalConsent.description')}</p>
          <form noValidate onSubmit={submit} className="space-y-4">
            <LegalConsentField
              legal={{
                checked: legalConsent,
                error: submitted ? missing.legalConsent : undefined,
                onChange: setLegalConsent,
              }}
              age={{
                checked: ageConsent,
                error: submitted ? missing.ageConsent : undefined,
                onChange: setAgeConsent,
              }}
            />
            {error && (
              <p role="alert" className="text-sm text-danger-text">
                {error}
              </p>
            )}
            <Button disabled={busy} className={`${primary} w-full`}>
              {busy ? i18n.t('app.legalConsent.saving') : i18n.t('app.auth.continue')}
            </Button>
          </form>
        </section>
      </div>
    </Layout>
  );
}
