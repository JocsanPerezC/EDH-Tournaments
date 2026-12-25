import { Button } from '@/components/ui/button';
import { panel, primary } from '@/components/ui/classes';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/state/AuthContext';
import i18n from '@/i18n';

/** /auth/confirmed: a donde llega el enlace del correo de confirmación. */
export function ConfirmedAccount() {
  const { user, loading } = useAuth();
  return (
    <Layout>
      <div className="mx-auto max-w-md text-center">
        <section className={panel}>
          <span className="text-4xl">✓</span>
          <h1 className="mt-3 text-2xl font-black">
            {loading
              ? i18n.t('app.auth.confirming')
              : user
                ? i18n.t('app.auth.confirmed')
                : i18n.t('app.auth.reviewConfirmation')}
          </h1>
          <p className="mt-3 text-muted-foreground">
            {user
              ? i18n.t('app.auth.confirmedDescription')
              : i18n.t('app.auth.confirmationDescription')}
          </p>
          {user && (
            <Button type="button" className={`${primary} mt-5`} onClick={() => window.close()}>
              {i18n.t('app.auth.closeTab')}
            </Button>
          )}
        </section>
      </div>
    </Layout>
  );
}
