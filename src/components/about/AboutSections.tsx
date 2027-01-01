import { useTranslation } from 'react-i18next';
import { Check, Store, Swords, Users } from 'lucide-react';

type Audience = { title: string; text: string };
const audienceIcons = [Swords, Users, Store];

/** Para quién es la app y qué incluye. Lo usan la página pública «Acerca de» y la de Ajustes. */
export function AboutSections() {
  const { t } = useTranslation();
  const audiences = t('landing.about.audiences', { returnObjects: true }) as unknown as Audience[];
  const features = t('landing.about.features', { returnObjects: true }) as unknown as string[];
  return (
    <>
      <section className="about-page__section" aria-labelledby="about-who">
        <h2 id="about-who">{t('landing.about.whoTitle')}</h2>
        <ul className="about-page__audiences">
          {audiences.map((audience, index) => {
            const Icon = audienceIcons[index] ?? Users;
            return (
              <li key={audience.title}>
                <Icon aria-hidden />
                <h3>{audience.title}</h3>
                <p>{audience.text}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="about-page__section" aria-labelledby="about-features">
        <h2 id="about-features">{t('landing.about.featuresTitle')}</h2>
        <ul className="about-page__features">
          {features.map((feature) => (
            <li key={feature}>
              <Check aria-hidden />
              {feature}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
