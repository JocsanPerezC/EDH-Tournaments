import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** Botón redondo para volver a cargar los datos de la pantalla. El icono gira mientras carga. */
export function RefreshButton({
  onClick,
  refreshing = false,
  disabled = refreshing,
}: {
  onClick: () => void;
  refreshing?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="outline"
      className="app-button app-button--secondary app-button--icon"
      aria-label={t('app.common.refresh')}
      title={t('app.common.refresh')}
      aria-busy={refreshing}
      disabled={disabled}
      onClick={onClick}
    >
      <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} aria-hidden />
    </Button>
  );
}
