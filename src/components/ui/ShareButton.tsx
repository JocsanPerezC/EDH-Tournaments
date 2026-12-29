import { useTranslation } from 'react-i18next';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { shareLink } from '@/components/ui/shareLink';

/** Botón redondo (con `label`, uno normal con ese texto) para compartir un enlace. */
export function ShareButton({
  url,
  title,
  label,
  className = 'app-button app-button--secondary',
}: {
  url: string;
  title: string;
  label?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="outline"
      className={label ? className : className + ' app-button--icon'}
      aria-label={label ? undefined : t('app.common.share')}
      title={label ? undefined : t('app.common.share')}
      onClick={() => void shareLink(url, title)}
    >
      <Share2 size={18} aria-hidden="true" />
      {label}
    </Button>
  );
}
