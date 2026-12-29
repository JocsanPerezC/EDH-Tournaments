import type { ReactNode } from 'react';
import { LockKeyhole, QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccountPrompt } from '@/features/trial/components/AccountPrompt';

/** Una mesa en miniatura, para los dibujos. */
const Tables = ({ count }: { count: number }) =>
  Array.from({ length: count }, (_, index) => <i key={index} />);

/** Sección Compartir: lo que un torneo real pone al alcance de la mesa, dibujado y con candado. */
export function TrialShare() {
  const { t } = useTranslation();
  const items: { key: 'code' | 'page' | 'screen'; drawing: ReactNode }[] = [
    { key: 'code', drawing: <QrCode className="trial-share__qr" /> },
    {
      key: 'page',
      drawing: (
        <span className="trial-share__phone">
          <b />
          <Tables count={2} />
          <b />
        </span>
      ),
    },
    {
      key: 'screen',
      drawing: (
        <span className="trial-share__screen">
          <Tables count={4} />
        </span>
      ),
    },
  ];
  return (
    <section className="standings-board">
      <header>
        <h2>{t('landing.trial.tabs.share')}</h2>
      </header>
      <p className="trial-lead">{t('landing.trial.shareLead')}</p>
      <ul className="trial-share">
        {items.map(({ key, drawing }) => (
          <li key={key}>
            <div className="trial-share__drawing" aria-hidden="true">
              {drawing}
              <LockKeyhole className="trial-share__lock" />
            </div>
            <h3>{t(`landing.trial.share.${key}.title`)}</h3>
            <p>{t(`landing.trial.share.${key}.text`)}</p>
          </li>
        ))}
      </ul>
      <AccountPrompt />
    </section>
  );
}
