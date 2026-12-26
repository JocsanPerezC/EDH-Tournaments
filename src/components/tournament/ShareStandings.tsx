import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { drawStandingsImage } from '@/components/tournament/standingsImage';
import { ShareImage } from '@/components/ui/ShareImage';
import type { Standing, Tournament } from '@/domain/types';
import { publicAppUrl } from '@/lib/publicUrl';

/**
 * Imagen con la clasificación de un torneo; aparece desde que hay resultados. El enlace solo va si
 * el torneo es público: en uno privado no llevaría a ninguna parte.
 */
export function ShareStandings({ tournament, rows }: { tournament: Tournament; rows: Standing[] }) {
  const { t } = useTranslation();
  const { name, isPublic, publicSlug, plannedRounds, status, rounds } = tournament;
  const round = rounds.length;
  const draw = useCallback(
    async () => ({
      blob: await drawStandingsImage(rows, {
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
      }),
    }),
    [rows, name, status, round, plannedRounds, isPublic, publicSlug, t],
  );
  if (!rows.some((row) => row.roundsPlayed)) return null;
  return (
    <ShareImage
      draw={draw}
      help={t('app.tournament.shareStandingsHelp')}
      alt={t('app.tournament.shareStandingsAlt', { name })}
      fileName={name}
    />
  );
}
