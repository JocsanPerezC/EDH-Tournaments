import type { ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BackLink } from '@/components/layout/BackLink';

/** Una página de Configuración: el enlace para volver, su título y su contenido. */
export function SettingsSection({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <BackLink to="/configuracion" label={t('app.settings.title')} />
      <section className="mx-auto max-w-2xl app-panel settings-section">
        <h1 className="flex items-center gap-3 text-3xl">
          <Icon className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {title}
        </h1>
        <div className="settings-section__body">{children}</div>
      </section>
    </div>
  );
}
