import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { PairFaces } from '@/components/tournament/PairFaces';
import { playerNames } from '@/components/tournament/playerNames';
import { standingPlayers } from '@/domain/pairs';
import type { Player } from '@/domain/types';

/** Los tres primeros de un torneo o de un evento, con el enlace a su clasificación. */
export function Leaders({
  rows,
  finished,
  to,
}: {
  rows: { player: Player; partner?: Player; rank: number; points: number }[];
  finished: boolean;
  to: string;
}) {
  const { t } = useTranslation();
  return (
    <section className="app-panel event-leaders">
      <div className="events-heading">
        <h2>{t('app.events.' + (finished ? 'podium' : 'leading'))}</h2>
        <Link className="events-link" to={to}>
          {t('app.events.seeStandings')}
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <ol>
        {rows.slice(0, 3).map(({ player, partner, rank, points }) => (
          <li key={player.id}>
            <b className={rank === 1 ? 'is-first' : undefined}>{rank}</b>
            <PairFaces players={standingPlayers({ player, partner })} className="event-face" />
            <span>{playerNames(standingPlayers({ player, partner }))}</span>
            <b>{t('app.events.points', { count: points })}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
