import { ChevronRight, CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SettingsSection } from '@/features/profile/components/SettingsSection';

const fromSettings = { state: { from: 'settings' } };
const newTab = { target: '_blank', rel: 'noreferrer' };
const links = [
  { key: 'contact', to: '/about#about-contact', ...fromSettings },
  { key: 'about', to: '/about', ...fromSettings },
  { key: 'privacy', to: '/privacy', ...newTab },
  { key: 'terms', to: '/terms', ...newTab },
];

/** Configuración → Ayuda e información. */
export function HelpPage() {
  const { t } = useTranslation();
  return (
    <SettingsSection icon={CircleHelp} title={t('app.settings.help.title')}>
      <ul className="app-settings__links">
        {links.map(({ key, ...link }) => (
          <li key={key}>
            <Link {...link}>
              {t(`app.settings.help.${key}`)}
              <ChevronRight aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </SettingsSection>
  );
}
