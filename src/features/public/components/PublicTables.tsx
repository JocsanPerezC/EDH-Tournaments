import { Hourglass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FinishedTables } from '@/components/tournament/FinishedTables';
import { playingTables } from '@/domain/freeTables';
import type { Tournament } from '@/domain/types';
import { PublicRound } from '@/features/public/components/PublicRound';
import { TableViewButton } from '@/features/public/components/TableViewButton';

/** Las mesas de un torneo sin rondas: las que se juegan, con su reloj, y debajo las terminadas. */
export function PublicTables({ tournament, youId }: { tournament: Tournament; youId?: string }) {
  const { t } = useTranslation();
  const playing = playingTables(tournament);
  const finished = tournament.status === 'finalizado';
  if (!tournament.rounds.length)
    return (
      <section className="app-empty-state">
        <span aria-hidden>
          <Hourglass />
        </span>
        <p>{t('app.freeTables.publicEmpty')}</p>
      </section>
    );
  return (
    <div className="free-tables">
      {!finished && (
        <div className="app-panel round-top">
          <p className="free-top__count">
            <strong>{t('app.freeTables.playing', { count: playing.length })}</strong>
          </p>
          {playing.length > 0 && <TableViewButton />}
        </div>
      )}
      {playing.length > 0 && (
        <PublicRound
          tournament={tournament}
          // Todas las mesas en juego, como si fueran de una misma ronda.
          round={{ ...playing[0], pods: playing.flatMap((round) => round.pods) }}
          youId={youId}
          title={t('app.freeTables.playingNow')}
          clockOf={(podId) => playing.find((round) => round.pods[0].id === podId)}
        />
      )}
      <FinishedTables tournament={tournament} />
    </div>
  );
}
