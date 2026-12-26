import { useEffect, useState, useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

const EXPLANATION_MS = 6000;

/**
 * Aviso sin conexión. La app instalada abre sin internet (y el contador funciona), pero los
 * torneos y las estadísticas vienen de Supabase: se explica en vez de mostrar errores sueltos.
 */
export function OfflineNotice() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return online ? null : <Notice />;
}

/** Llega como una notificación y se encoge a una etiqueta, que al tocarla vuelve a explicar. */
function Notice() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setOpen(false), EXPLANATION_MS);
    return () => window.clearTimeout(timer);
  }, [open]);
  return (
    <div className="offline-notice" role="status">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <WifiOff aria-hidden size={16} />
        <span>
          <strong>{t('app.messages.offline')}</strong>
          {open && <small>{t('app.messages.offlineHelp')}</small>}
        </span>
      </button>
    </div>
  );
}
