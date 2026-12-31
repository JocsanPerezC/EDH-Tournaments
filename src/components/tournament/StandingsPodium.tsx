import { useLayoutEffect, useRef } from 'react';
import type { Standing } from '@/domain/types';
import { ParticipantName } from '@/components/player/PlayerLink';
import { Crown } from '@/components/tournament/BattleGlyphs';
import { Avatar } from '@/components/ui/Avatar';
import i18n from '@/i18n';
import { raisePodium } from '@/lib/appearance/screenMotion';

/**
 * Los tres primeros, con el ganador al centro; lo usan Clasificación y la vista pública. El orden
 * visual lo pone el CSS: en el documento siguen siendo 1, 2 y 3. Va igual que `standingsImage.ts`.
 */
export function StandingsPodium({
  rows,
  tracksKills,
  freeTables = false,
  crowned = false,
  tournamentId,
  movedRankIds = [],
}: {
  rows: Standing[];
  tracksKills: boolean;
  /** Mesas libres: en vez del win rate, cuántas mesas jugó. */
  freeTables?: boolean;
  /** Ya hay ganador: el primer puesto lleva corona. Si empatan, la llevan todos. */
  crowned?: boolean;
  /** Con él, el podio sube la primera vez que se ve al ganador. */
  tournamentId?: string;
  movedRankIds?: string[];
}) {
  const podium = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    if (crowned && tournamentId) raisePodium(podium.current!, tournamentId);
  }, [crowned, tournamentId]);
  return (
    <ol className="standings-podium" ref={podium}>
      {rows.slice(0, 3).map((row) => (
        <li
          className={`standings-podium__place standings-podium__place--${row.rank} ${
            movedRankIds.includes(row.player.id) ? 'standings-row--moved' : ''
          }`}
          key={row.player.id}
        >
          <span className="standings-podium__photo">
            {crowned && row.rank === 1 && <Crown className="standings-podium__crown" />}
            <Avatar
              name={row.player.name}
              src={row.player.avatarUrl}
              className="standings-podium__avatar"
            />
            <span className="standings-podium__rank">{row.rank}</span>
          </span>
          <strong>
            <ParticipantName player={row.player} />
          </strong>
          <b>
            {row.points} <small>{i18n.t('app.common.points')}</small>
          </b>
          <em>
            {tracksKills && (
              <>
                {i18n.t('app.tournament.podiumKills', { count: row.kills })}
                {' · '}
              </>
            )}
            {freeTables
              ? i18n.t('app.freeTables.podiumTables', { count: row.roundsPlayed })
              : i18n.t('app.tournament.podiumWinRate', { rate: Math.round(row.winRate) })}
          </em>
        </li>
      ))}
    </ol>
  );
}
