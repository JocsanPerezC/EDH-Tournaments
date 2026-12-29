import { Link } from 'react-router-dom';
import { ExternalLink, Eye } from 'lucide-react';
import { copyLinkWithToast } from '@/components/ui/clipboard';
import { CopyField } from '@/components/ui/CopyField';
import { ShareButton } from '@/components/ui/ShareButton';
import { primary } from '@/components/ui/classes';
import { publicAppUrl } from '@/lib/publicUrl';
import i18n from '@/i18n';

/** Enlace de la vista pública para copiarlo, abrirlo o compartirlo (con vista previa al pegarlo). */
export function PublicLinkPanel({
  name,
  publicSlug,
  className = '',
}: {
  name: string;
  publicSlug: string;
  className?: string;
}) {
  const path = `/t/${publicSlug}`;
  const url = publicAppUrl(path);
  return (
    <section
      className={`notice-board ${className}`.trim()}
      aria-labelledby="tournament-public-link-title"
    >
      <header>
        <span>
          <Eye size={16} aria-hidden />
        </span>
        <div>
          <h2 id="tournament-public-link-title">{i18n.t('app.tournament.publicView')}</h2>
          <p>{i18n.t('app.tournament.publicLinkDescription')}</p>
        </div>
      </header>
      <div className="public-link">
        <CopyField
          value={url}
          label={i18n.t('app.tournament.publicLinkLabel')}
          copyLabel={i18n.t('app.joinLink.copy')}
          onCopy={() => void copyLinkWithToast(url)}
        />
        <Link
          className="app-button app-button--secondary app-button--icon"
          to={path}
          target="_blank"
          // Página propia: así la pestaña nueva puede ofrecer «Cerrar pestaña».
          rel="opener"
          aria-label={i18n.t('app.tournament.openPublicView')}
          title={i18n.t('app.tournament.openPublicView')}
        >
          <ExternalLink size={16} aria-hidden />
        </Link>
        <ShareButton url={url} title={name} className={primary} />
      </div>
    </section>
  );
}
