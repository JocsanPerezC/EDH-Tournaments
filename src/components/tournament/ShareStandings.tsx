import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { drawStandingsImage } from '@/components/tournament/standingsImage';
import { ShareButton } from '@/components/ui/ShareButton';
import { ShareImage, type ShareTarget } from '@/components/ui/ShareImage';
import { tournamentImage, winnersImage, type Standing, type Tournament } from '@/domain/types';
import { publicAppUrl } from '@/lib/publicUrl';

/**
 * Imagen con la clasificación de un torneo; aparece desde que hay resultados. El enlace solo va si
 * el torneo es público: en uno privado no llevaría a ninguna parte. Con `link`, el mismo botón
 * comparte también el enlace del torneo, y sin resultados es lo único que comparte.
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
  const { name, isPublic, publicSlug, plannedRounds, status, rounds } = tournament;
  const round = rounds.length;
  const cover = winnersImage(tournament) ?? tournamentImage(tournament);
  const draw = useCallback(async () => {
    const { blob, coverFailed } = await drawStandingsImage(
      rows,
      {
        name,
        status:
          status === 'finalizado'
            ? t('app.tournament.finalStandings')
            : t('app.tournament.roundOf', { number: round, total: Math.max(plannedRounds, round) }),
        points: (count) => t('app.common.pointsShort', { count }),
        more: (count) => t('app.common.imageMore', { count }),
        site:
          isPublic && publicSlug
            ? publicAppUrl(`/t/${publicSlug}`).replace(/^https?:\/\//, '')
            : 'EDH Tournaments',
      },
      cover,
    );
    return { blob, notice: coverFailed ? t('app.tournament.imageNotIncluded') : undefined };
  }, [rows, name, status, round, plannedRounds, isPublic, publicSlug, cover, t]);
  if (!rows.some((row) => row.roundsPlayed))
    return link ? <ShareButton {...link} className="app-button app-button--primary" /> : null;
  return (
    <ShareImage
      draw={draw}
      help={t('app.tournament.shareStandingsHelp')}
      alt={t('app.tournament.shareStandingsAlt', { name })}
      fileName={name}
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
