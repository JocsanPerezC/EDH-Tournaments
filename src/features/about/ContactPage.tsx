import { useTranslation } from 'react-i18next';
import { ContactDetails } from '@/components/about/ContactDetails';
import { PublicInfoLayout } from '@/features/about/components/PublicInfoLayout';

/** "Contacto", sin entrar a la cuenta. */
export function ContactPage() {
  const { t } = useTranslation();
  return (
    <PublicInfoLayout title={t('landing.about.contactTitle')}>
      <section className="about-page__section">
        <ContactDetails />
      </section>
    </PublicInfoLayout>
  );
}
