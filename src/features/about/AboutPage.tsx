import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AboutSections } from '@/components/about/AboutSections';
import { PublicInfoLayout } from '@/features/about/components/PublicInfoLayout';

/** "Acerca de", sin entrar a la cuenta: qué hace la app y para quién es. */
export function AboutPage() {
  const { t } = useTranslation();
  return (
    <PublicInfoLayout title={t('landing.about.title')}>
      <section className="about-page__section">
        <p className="about-page__lead">{t('landing.about.lead')}</p>
        <div className="about-page__actions">
          <Link className="app-button app-button--primary" to="/trial">
            {t('landing.about.tryIt')}
          </Link>
          <Link className="app-button app-button--secondary" to="/register">
            {t('landing.navigation.createAccount')}
          </Link>
        </div>
      </section>
      <AboutSections />
    </PublicInfoLayout>
  );
}
