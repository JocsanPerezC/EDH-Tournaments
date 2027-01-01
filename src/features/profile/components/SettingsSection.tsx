import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackLink } from '@/components/layout/BackLink';
import { PageLine } from '@/components/layout/PageLine';

/** Una página de Ajustes: el enlace para volver, su título en la franja y su contenido. */
export function SettingsSection({
  title,
  inHelp = false,
  children,
}: {
  title: string;
  /** Un tema de Ayuda: volver lleva a Ayuda y no al índice de Ajustes. */
  inHelp?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <BackLink
        to={inHelp ? '/configuracion/ayuda' : '/configuracion'}
        label={t(inHelp ? 'app.settings.help.title' : 'app.settings.title')}
      />
      <PageLine title={<h1>{title}</h1>} />
      <section className="mx-auto max-w-2xl app-panel settings-section">{children}</section>
    </div>
  );
}
