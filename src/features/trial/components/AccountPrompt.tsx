import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';

/** Lo que se gana con una cuenta, dicho en una frase, y el botón para crearla. */
export function AccountPrompt({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="account-prompt">
      {children && <p>{children}</p>}
      <Button asChild className={primary}>
        <Link to="/register">{t('landing.trial.createAccountFree')}</Link>
      </Button>
    </div>
  );
}
