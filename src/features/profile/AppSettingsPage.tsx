import {
  ChevronRight,
  CircleHelp,
  CircleUserRound,
  FileText,
  KeyRound,
  LockKeyhole,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getUserProfile } from '@/lib/account/userProfile';
import { useAuth } from '@/state/AuthContext';

/** Configuración: una tarjeta por tema. Cada una abre su página. */
export function AppSettingsPage() {
  const { t } = useTranslation();
  const { user, isAdmin, isPlayer } = useAuth();
  const signedIn = Boolean(user);
  const cards = [
    { key: 'profile', to: '/configuracion/perfil', icon: CircleUserRound, show: signedIn },
    {
      key: 'privacy',
      to: '/configuracion/privacidad',
      icon: LockKeyhole,
      show: signedIn && isPlayer,
    },
    { key: 'access', to: '/configuracion/acceso', icon: KeyRound, show: signedIn },
    {
      key: 'preferences',
      to: '/configuracion/preferencias',
      icon: SlidersHorizontal,
      show: true,
    },
    { key: 'data', to: '/mis-datos', icon: FileText, show: signedIn },
    { key: 'help', to: '/configuracion/ayuda', icon: CircleHelp, show: true },
  ].filter((card) => card.show);

  return (
    <div className="dashboard-board settings-hub">
      <header>
        <h1 className="flex items-center gap-3">
          <Settings className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {t('app.settings.title')}
        </h1>
        {user && (
          <p>
            {t('app.settings.signedInAs')} <strong>{getUserProfile(user).nickname}</strong> (
            {user.email}). {!isAdmin && <Link to="/perfil">{t('app.settings.viewProfile')}</Link>}
          </p>
        )}
      </header>
      <ul>
        {cards.map(({ key, to, icon: Icon }) => (
          <li key={key}>
            <Link to={to}>
              <Icon aria-hidden="true" />
              <span>
                <strong>
                  {t(`app.settings.${key}.title`)}
                  <ChevronRight aria-hidden="true" />
                </strong>
                <small>{t(`app.settings.${key}.text`)}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
