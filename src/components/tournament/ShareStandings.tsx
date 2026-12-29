import { useTranslation } from 'react-i18next';
import { useStandingsImage } from '@/components/tournament/useStandingsImage';
import { ShareButton } from '@/components/ui/ShareButton';
import { ShareImage, type ShareTarget } from '@/components/ui/ShareImage';
import type { Standing, Tournament } from '@/domain/types';

/**
 * Botón con la imagen de la clasificación de un torneo; aparece desde que hay resultados. Con
 * `link`, el mismo botón comparte también el enlace del torneo, y sin resultados es lo único que
 * comparte.
 */
export function ShareStandings({
  tournament,
  rows,
  link,
}: {
  tournament: Tournament;
  rows: Standing[];
  link?: ShareTarget;
}) {
  const { t } = useTranslation();
  const image = useStandingsImage(tournament, rows);
  if (!image)
    return link ? <ShareButton {...link} className="app-button app-button--primary" /> : null;
  return (
    <ShareImage
      {...image}
      link={
        link && {
          ...link,
          label: t('app.tournament.shareLink'),
          imageLabel: t('app.tournament.shareStandings'),
        }
      }
    />
  );
}
