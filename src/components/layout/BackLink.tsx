import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export type BackTarget = {
  to: string;
  /** Solo el nombre del lugar («Mis torneos»): la flecha ya dice «volver». */
  label: string;
};

/**
 * Volver, igual en toda la app: arriba a la izquierda y a un lugar fijo (no a la página anterior).
 * Justo antes de una `PageLine` es solo la flecha, en la misma línea del nombre. En una pestaña que abrió la app va `CloseTabButton`.
 */
export function BackLink({ to, label }: BackTarget) {
  const { t } = useTranslation();
  const name = t('app.common.backTo', { place: label });
  return (
    <Link to={to} className="back-link" aria-label={name} title={name}>
      <ArrowLeft size={16} aria-hidden />
      <span>{label}</span>
    </Link>
  );
}

export function CloseTabButton() {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="back-link"
      title={t('app.public.closeTab')}
      onClick={() => window.close()}
    >
      <X size={16} aria-hidden />
      <span>{t('app.public.closeTab')}</span>
    </button>
  );
}
