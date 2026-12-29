import {
  BarChart3,
  ClipboardList,
  LockKeyhole,
  Share2,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type TrialTab = 'players' | 'rounds' | 'standings' | 'statistics' | 'share';

const TABS: { key: TrialTab; icon: LucideIcon; locked?: boolean }[] = [
  { key: 'players', icon: Users },
  { key: 'rounds', icon: ClipboardList },
  { key: 'standings', icon: Trophy },
  { key: 'statistics', icon: BarChart3, locked: true },
  { key: 'share', icon: Share2, locked: true },
];

/** Secciones de la prueba: pestañas en computadora y la barra inferior de la app en celular. */
export function TrialNav({
  value,
  onChange,
}: {
  value: string;
  onChange: (tab: TrialTab) => void;
}) {
  const { t } = useTranslation();
  return (
    <nav className="app-mobile-nav trial-nav" aria-label={t('landing.trial.navigation')}>
      {TABS.map(({ key, icon: Icon, locked }) => (
        <button
          type="button"
          key={key}
          className={`app-sidebar__link${value === key ? ' is-active' : ''}`}
          aria-current={value === key ? 'true' : undefined}
          onClick={() => onChange(key)}
        >
          <Icon aria-hidden />
          <span>{t(`landing.trial.tabs.${key}`)}</span>
          {locked && (
            <>
              <LockKeyhole className="trial-nav__lock" aria-hidden />
              <span className="sr-only">{t('landing.trial.needsAccount')}</span>
            </>
          )}
        </button>
      ))}
    </nav>
  );
}
