import type { ReactNode } from 'react';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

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
    <section className="mx-auto max-w-2xl app-panel settings-section">
      <Link to="/configuracion" className="public-scoreboard__back">
        <ArrowLeft size={16} aria-hidden />
        {t('app.settings.title')}
      </Link>
      <h1 className="flex items-center gap-3 text-3xl">
        <Icon className="size-7 shrink-0 text-accent" aria-hidden="true" />
        {title}
      </h1>
      <div className="settings-section__body">{children}</div>
    </section>
  );
}
