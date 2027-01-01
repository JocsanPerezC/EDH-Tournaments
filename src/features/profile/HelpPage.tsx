import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SettingsSection } from '@/features/profile/components/SettingsSection';

const newTab = { target: '_blank', rel: 'noreferrer' };
const links = [
  { key: 'contact', to: '/configuracion/ayuda/contacto' },
  { key: 'about', to: '/configuracion/ayuda/acerca' },
  { key: 'privacy', to: '/privacy', ...newTab },
  { key: 'terms', to: '/terms', ...newTab },
];

/** Ajustes → Ayuda e información. */
export function HelpPage() {
  const { t } = useTranslation();
  return (
    <SettingsSection title={t('app.settings.help.title')}>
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
