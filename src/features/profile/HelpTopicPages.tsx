import { useTranslation } from 'react-i18next';
import { AboutSections } from '@/components/about/AboutSections';
import { ContactDetails } from '@/components/about/ContactDetails';
import { SettingsSection } from '@/features/profile/components/SettingsSection';

/** Ajustes → Ayuda → Contacto. Fuera de la app, lo mismo está en la página pública `/contact`. */
export function ContactPage() {
  const { t } = useTranslation();
  return (
    <SettingsSection title={t('app.settings.help.contact')} inHelp>
      <ContactDetails />
    </SettingsSection>
  );
}

/** Ajustes → Ayuda → Acerca de. Fuera de la app, lo mismo está en la página pública `/about`. */
export function AboutAppPage() {
  const { t } = useTranslation();
  return (
    <SettingsSection title={t('app.settings.help.about')} inHelp>
      <p className="about-page__lead">{t('landing.about.lead')}</p>
      <AboutSections />
    </SettingsSection>
  );
}
