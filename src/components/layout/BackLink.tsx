import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export type BackTarget = {
  to: string;
  /** Solo el nombre del lugar («Mis torneos»): la flecha ya dice «volver». */
  label: string;
};

/**
 * Volver, igual en toda la app: arriba a la izquierda, antes del título, y a un lugar fijo (no a la
 * página anterior). En una pestaña que abrió la app va `CloseTabButton`.
 */
export function BackLink({ to, label }: BackTarget) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="back-link" aria-label={t('app.common.backTo', { place: label })}>
      <ArrowLeft size={16} aria-hidden />
      {label}
    </Link>
  );
}

export function CloseTabButton() {
  const { t } = useTranslation();
  return (
    <button type="button" className="back-link" onClick={() => window.close()}>
      <X size={16} aria-hidden />
      {t('app.public.closeTab')}
    </button>
  );
}
