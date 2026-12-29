import { useTranslation } from 'react-i18next';
import { Check, Download } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { useQrImage } from '@/components/ui/useQrImage';
import { devicePlatform, LIFE_COUNTER_APK_URL } from '@/lib/lifeCounterApp';

const FEATURES = ['results', 'modes', 'history'] as const;

/** Life Counter, la app para Android: qué agrega al contador de la web y cómo instalarla. */
export function LifeCounterApp({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const onAndroid = devicePlatform() === 'android';
  return (
    <Modal
      title={t('app.counter.app.title')}
      description={t('app.counter.app.description')}
      onClose={onClose}
      dialogClassName="counter-app"
    >
      <ul className="counter-app__features">
        {FEATURES.map((feature) => (
          <li key={feature}>
            <Check aria-hidden="true" />
            {t(`app.counter.app.${feature}`)}
          </li>
        ))}
      </ul>
      {!onAndroid && <AppQr />}
      <a
        className={`app-button ${onAndroid ? 'app-button--primary' : 'app-button--secondary'} counter-app__download`}
        href={LIFE_COUNTER_APK_URL}
      >
        <Download aria-hidden="true" />
        {t(onAndroid ? 'app.counter.app.download' : 'app.counter.app.downloadFile')}
      </a>
      <p className="counter-app__note">{t('app.counter.app.install')}</p>
      <p className="counter-app__note">{t('app.counter.app.requirements')}</p>
    </Modal>
  );
}

/** En una computadora la app no se instala: el QR la descarga en el celular. */
function AppQr() {
  const { t } = useTranslation();
  const { image, failed } = useQrImage(LIFE_COUNTER_APK_URL);
  if (failed) return null;
  return (
    <div className="counter-app__qr">
      <span>{image && <img src={image} alt={t('app.counter.app.qrAlt')} />}</span>
      <p>{t('app.counter.app.scan')}</p>
    </div>
  );
}
