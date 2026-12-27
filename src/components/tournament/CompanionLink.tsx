import { useTranslation } from 'react-i18next';
import { Smartphone } from 'lucide-react';
import { companionLink } from '@/domain/companion';

/** Enlace para abrir el torneo en Magic Companion. Sin un enlace válido no muestra nada. */
export function CompanionLink({ url }: { url?: string | null }) {
  const { t } = useTranslation();
  const link = companionLink(url);
  return link ? (
    <a className="events-link" href={link} target="_blank" rel="noreferrer">
      <Smartphone aria-hidden size={16} />
      {t('app.companion.open')}
    </a>
  ) : null;
}
