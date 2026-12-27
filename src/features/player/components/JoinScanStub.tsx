import { useTranslation } from 'react-i18next';
import { QrCode } from 'lucide-react';

/** Talón de la entrada: abre la cámara para leer el QR de la invitación. */
export function JoinScanStub({ disabled, onScan }: { disabled?: boolean; onScan: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="join-scan"
      disabled={disabled}
      aria-label={t('app.join.scanQr')}
      aria-describedby="join-scan-help"
      onClick={onScan}
    >
      <span className="join-scan__finder" aria-hidden="true">
        <QrCode />
      </span>
      <span className="join-scan__text">
        <strong>{t('app.join.scanQr')}</strong>
        <small id="join-scan-help">{t('app.join.scanQrDescription')}</small>
      </span>
    </button>
  );
}
