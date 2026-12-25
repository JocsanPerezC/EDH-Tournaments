import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { panel, primary } from '@/components/ui/classes';
import { Layout } from '@/components/layout/Layout';
import i18n from '@/i18n';

/** La contraseña ya se cambió. */
export function PasswordUpdated() {
  return (
    <Layout showHeader={false} hideNavigation>
      <div className="mx-auto max-w-md text-center">
        <section className={panel}>
          <span className="text-4xl">✓</span>
          <h1 className="mt-3 text-2xl font-black">{i18n.t('app.auth.passwordReset')}</h1>
          <p className="mt-3 text-muted-foreground">
            {i18n.t('app.auth.passwordResetDescription')}
          </p>
        </section>
      </div>
    </Layout>
  );
}

/** El enlace de recuperación se abrió en otra pestaña: esta ya se puede cerrar. */
export function RecoveryOpened() {
  return (
    <Layout showHeader={false} hideNavigation>
      <div className="mx-auto max-w-md text-center">
        <section className={panel}>
          <span className="text-4xl">✓</span>
          <h1 className="mt-3 text-2xl font-black">{i18n.t('app.auth.recoveryLinkOpened')}</h1>
          <p className="mt-3 text-muted-foreground">
            {i18n.t('app.auth.recoveryLinkOpenedDescription')}
          </p>
          <Button type="button" className={`${primary} mt-5 w-full`} onClick={() => window.close()}>
            {i18n.t('app.auth.closeTab')}
          </Button>
          <p className="mt-3 text-sm text-muted-foreground">{i18n.t('app.auth.closeTabHelp')}</p>
        </section>
      </div>
    </Layout>
  );
}

/** El enlace para restablecer la contraseña venció o no es válido. */
export function InvalidResetLink() {
  return (
    <Layout showHeader={false} hideNavigation>
      <div className="mx-auto max-w-md">
        <section className={panel}>
          <h1 className="text-2xl font-black">{i18n.t('app.auth.reset')}</h1>
          <p className="mt-3 text-muted-foreground">{i18n.t('app.auth.invalidResetLink')}</p>
          <Button asChild className={`${primary} mt-5 w-full`}>
            <Link to="/forgot-password">{i18n.t('app.auth.requestNewLink')}</Link>
          </Button>
        </section>
      </div>
    </Layout>
  );
}
