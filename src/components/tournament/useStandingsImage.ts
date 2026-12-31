import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { drawStandingsImage } from '@/components/tournament/standingsImage';
import {
  hasWinners,
  tournamentImage,
  winnersImage,
  type Standing,
  type Tournament,
} from '@/domain/types';
import { finishedTables } from '@/domain/freeTables';
import { publicAppUrl } from '@/lib/publicUrl';

/**
 * Lo que necesita `ShareImageDialog` para la imagen de la clasificación; nada hasta que haya
 * resultados. El enlace solo va en la imagen si el torneo es público: en uno privado no llevaría a
 * ninguna parte.
 */
export function useStandingsImage(tournament: Tournament, rows: Standing[]) {
  const { t } = useTranslation();
  const { name, isPublic, publicSlug, plannedRounds, freeTables, status, rounds } = tournament;
  const round = rounds.length;
  const finishedCount = freeTables ? finishedTables(tournament).length : 0;
  const crowned = hasWinners(tournament);
  const cover = winnersImage(tournament) ?? tournamentImage(tournament);
  const draw = useCallback(async () => {
    const { blob, coverFailed } = await drawStandingsImage(
      rows,
      {
        name,
        status:
          status === 'finalizado'
            ? t('app.tournament.finalStandings')
            : freeTables
              ? t('app.freeTables.finishedCount', { count: finishedCount })
              : t('app.tournament.roundOf', {
                  number: round,
                  total: Math.max(plannedRounds, round),
                }),
        crowned,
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
  }, [
    rows,
    name,
    status,
    round,
    plannedRounds,
    freeTables,
    finishedCount,
    isPublic,
    publicSlug,
    crowned,
    cover,
    t,
  ]);
  if (!rows.some((row) => row.roundsPlayed)) return undefined;
  return {
    draw,
    help: t('app.tournament.shareStandingsHelp'),
    alt: t('app.tournament.shareStandingsAlt', { name }),
    fileName: name,
  };
}
