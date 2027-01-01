import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { NavigationLink } from '@/components/layout/NavigationLink';
import { NavigationMenuButton } from '@/components/layout/NavigationMenuButton';
import { useGlobalNavigation } from '@/components/layout/useGlobalNavigation';
import { useAuth } from '@/state/AuthContext';

/**
 * Cabecera de la app en computadora, pegada arriba: la marca de la portada, el menú del rol, la
 * acción destacada y la cuenta. No cambia al entrar a un torneo o a un evento.
 */
export function AppTopbar() {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const { items, create } = useGlobalNavigation();
  return (
    <header className="app-topbar">
      <div className="landing-header__bar">
        <Link
          to={isAdmin ? '/admin' : '/dashboard'}
          className="landing-header__brand"
          aria-label="EDH Tournaments"
        >
          <img src="/edh-tournaments-icon.svg" alt="" />
          <span className="landing-header__brand-name">
            EDH <span>Tournaments</span>
          </span>
        </Link>
        <nav aria-label={t('app.shell.navigation')} className="app-topbar__nav">
          {items
            .filter((item) => !item.accent)
            .map((item) => (
              <NavigationLink item={item} key={item.to} />
            ))}
          {/* La acción destacada va al final, junto a la cuenta. */}
          {items
            .filter((item) => item.accent)
            .map((item) => (
              <NavigationLink item={item} key={item.to} />
            ))}
          {create && <NavigationMenuButton item={create} />}
        </nav>
        <AccountMenu placement="top" />
      </div>
    </header>
  );
}
