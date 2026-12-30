import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackLink } from '@/components/layout/BackLink';
import { PageLine } from '@/components/layout/PageLine';

/** Una página de Configuración: el enlace para volver, su título en la franja y su contenido. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div>
      <BackLink to="/configuracion" label={t('app.settings.title')} />
      <PageLine title={<h1>{title}</h1>} />
      <section className="mx-auto max-w-2xl app-panel settings-section">{children}</section>
    </div>
  );
}
