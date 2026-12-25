import { useTranslation } from 'react-i18next';
import { Faq } from '@/features/landing/components/Faq';
import { FinalCta } from '@/features/landing/components/FinalCta';
import { LandingFooter } from '@/features/landing/components/LandingFooter';
import { ScaledFrame, ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';

export function LandingSection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="landing"
      titleKey="app.showcase.landing"
      sources={[
        'LandingPage · src/features/landing/LandingPage.tsx',
        'src/features/landing/components/*.tsx',
      ]}
    >
      <p className="showcase-note m-0">{t('app.showcase.landingRemoved')}</p>
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <Variant
          label={`IntroScene · NightScroll · PodPlanner · TwoSides (${t('app.showcase.desktop')})`}
        >
          <ScaledFrame height={800} scale={0.5}>
            <iframe
              className="showcase-iframe"
              src="/"
              title={t('app.showcase.landingFrame')}
              loading="lazy"
            />
          </ScaledFrame>
        </Variant>
        <Variant label={`LandingPage (${t('app.showcase.mobile')})`}>
          <ScaledFrame width={390} height={760} scale={0.55}>
            <iframe
              className="showcase-iframe"
              src="/"
              title={t('app.showcase.landingFrame')}
              loading="lazy"
            />
          </ScaledFrame>
        </Variant>
      </div>
      <p className="showcase-note m-0">{t('app.showcase.landingFrameHint')}</p>
      <ShowcaseAuthProvider signedIn={false}>
        <div className="landing-theme grid gap-5">
          <Variant label="Faq" className="showcase-variant--bleed">
            <Faq />
          </Variant>
          <Variant label="FinalCta" className="showcase-variant--bleed">
            <FinalCta />
          </Variant>
          <Variant label="LandingFooter" className="showcase-variant--bleed">
            <LandingFooter />
          </Variant>
        </div>
      </ShowcaseAuthProvider>
    </ShowcaseSection>
  );
}
