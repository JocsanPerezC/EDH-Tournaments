import { useTranslation } from 'react-i18next';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { standings } from '@/domain/scoring';
import { hasWinners, type Tournament } from '@/domain/types';
import { AccountPrompt } from '@/features/trial/components/AccountPrompt';

/** Sección Clasificación: el podio completo; la tabla se ve borrosa y se abre con una cuenta. */
export function TrialStandings({
  tournament,
  onRounds,
}: {
  tournament: Tournament;
  onRounds: () => void;
}) {
  const { t } = useTranslation();
  const played = tournament.rounds.some((round) => round.status === 'completada');
  // Nadie tiene foto en la prueba: el arte de su comandante le da cara al podio.
  const rows = standings(tournament).map((row) => ({
    ...row,
    player: { ...row.player, avatarUrl: row.player.deck?.commanderImage },
  }));
  return (
    <>
      <section className="standings-board">
        <h2 className="sr-only">{t('app.tournament.standings')}</h2>
        {played ? (
          <>
            <StandingsPodium
              rows={rows}
              tracksKills={tournament.tracksKills !== false}
              crowned={hasWinners(tournament)}
              tournamentId={tournament.id}
            />
            <div className="trial-locked">
              <div className="trial-locked__content" aria-hidden="true" inert>
                <StandingsTable
                  rows={rows}
                  tracksKills={tournament.tracksKills !== false}
                  tracksFirstBlood={tournament.tracksFirstBlood === true}
                  tieBreakers={tournament.tieBreakers}
                />
              </div>
              <AccountPrompt>{t('landing.trial.standingsLocked')}</AccountPrompt>
            </div>
          </>
        ) : (
          <div className="app-empty-state">
            <p>{t('landing.trial.noStandings')}</p>
            <Button className={primary} onClick={onRounds}>
              {t('landing.trial.goToRound')}
            </Button>
          </div>
        )}
      </section>
      {played && <StandingsHelp rules={tournament} />}
    </>
  );
}
