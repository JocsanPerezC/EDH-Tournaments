import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { ToastViewport } from '@/components/ui/ToastViewport';

/** La barra del landing con las acciones de la prueba (idioma, salir, crear cuenta) y avisos. */
export function TrialShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen">
      <header className="landing-header trial-header">
        <div className="landing-header__bar">
          <Link to="/" className="landing-header__brand" aria-label="EDH Tournaments">
            <img src="/edh-tournaments-icon.svg" alt="" />
            <span className="landing-header__brand-name">
              EDH <span>Tournaments</span>
            </span>
          </Link>
          <div className="landing-header__actions">
            <LanguageSelector compact />
            <Button asChild variant="outline" className="trial-header__exit app-button--danger">
              <Link to="/">{t('landing.trial.exit')}</Link>
            </Button>
            <Button asChild className="landing-account">
              <Link to="/register">
                <span className="landing-account__full">
                  {t('landing.trial.createAccountFree')}
                </span>
                <span className="landing-account__short">
                  {t('landing.navigation.createAccount')}
                </span>
              </Link>
            </Button>
          </div>
        </div>
      </header>
      {children}
      <ToastViewport />
    </div>
  );
}
