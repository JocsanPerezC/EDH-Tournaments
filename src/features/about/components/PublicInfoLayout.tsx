import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackLink } from '@/components/layout/BackLink';
import { PageLine } from '@/components/layout/PageLine';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { LandingFooter } from '@/features/landing/components/LandingFooter';

/** Marco de las páginas informativas de afuera: la misma franja que dentro de la app y el pie del landing. */
export function PublicInfoLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="landing-theme flex min-h-screen flex-col">
      <main className="about-page">
        <BackLink to="/" label={t('app.shell.home')} />
        <PageLine title={<h1>{title}</h1>} side={<LanguageSelector compact="mobile" />} />
        {children}
      </main>
      <LandingFooter />
      <ToastViewport />
    </div>
  );
}
