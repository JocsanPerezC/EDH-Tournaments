import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTournaments } from '@/state/TournamentContext';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import { StandingsInfo } from '@/components/tournament/StandingsInfo';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { WinnersPhoto } from '@/components/tournament/WinnersPhoto';
import { hasWinners } from '@/domain/types';
import { StandingsActions } from '@/features/tournaments/components/StandingsActions';
import i18n from '@/i18n';

export function Standings() {
  const { id } = useParams();
  const { standingsFor, tournaments } = useTournaments();
  const rows = standingsFor(id!);
  const tournament = tournaments.find((item) => item.id === id);
  const tracksKills = tournament?.tracksKills !== false;
  const tracksFirstBlood = tournament?.tracksFirstBlood === true;
  const previousRanks = useRef(new Map<string, number>());
  const [movedRankIds, setMovedRankIds] = useState<string[]>([]);
  const movedRanksTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const nextRanks = new Map(rows.map((row) => [row.player.id, row.rank]));
    if (!previousRanks.current.size) {
      previousRanks.current = nextRanks;
      return;
    }
    const changed = rows
      .filter((row) => previousRanks.current.get(row.player.id) !== row.rank)
      .map((row) => row.player.id);
    previousRanks.current = nextRanks;
    if (!changed.length) return;
    setMovedRankIds(changed);
    if (movedRanksTimer.current) window.clearTimeout(movedRanksTimer.current);
    movedRanksTimer.current = window.setTimeout(() => setMovedRankIds([]), 320);
  }, [rows]);
  useEffect(
    () => () => {
      if (movedRanksTimer.current) window.clearTimeout(movedRanksTimer.current);
    },
    [],
  );
  return (
    <>
      <section className="standings-board">
        <header>
          <h2>
            {i18n.t('app.tournament.standings')}
            {tournament && <StandingsInfo rules={tournament} />}
          </h2>
          {tournament && <StandingsActions tournament={tournament} rows={rows} />}
        </header>
        {tournament && <WinnersPhoto tournament={tournament} />}
        {rows.length > 0 && (
          <StandingsPodium
            rows={rows}
            tracksKills={tracksKills}
            crowned={Boolean(tournament && hasWinners(tournament))}
            movedRankIds={movedRankIds}
          />
        )}
        <StandingsTable
          rows={rows}
          tracksKills={tracksKills}
          tracksFirstBlood={tracksFirstBlood}
          tieBreakers={tournament?.tieBreakers}
          movedRankIds={movedRankIds}
        />
      </section>
      {rows.length > 0 && <StandingsHelp />}
    </>
  );
}
