import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { standings } from '@/domain/scoring';
import { TournamentDuel } from '@/features/player/components/TournamentDuel';
import { PublicTables } from '@/features/public/components/PublicTables';
import { showcaseDuels } from '@/features/showcase/fixtures/players';
import {
  showcaseFreePairsTournament,
  showcaseFreeTournament,
} from '@/features/showcase/fixtures/tournaments';
import { ShowcaseTournamentProvider } from '@/features/showcase/providers';
import { noop } from '@/features/showcase/sections/noop';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { FreeTables } from '@/features/tournaments/FreeTables';
import { OverviewBoard } from '@/features/tournaments/Overview';

/** Un torneo sin rondas: su pantalla Mesas, el Resumen, la clasificación y lo que ven los demás. */
export function FreeTablesSection() {
  const rows = standings(showcaseFreeTournament);
  return (
    <ShowcaseTournamentProvider>
      <ShowcaseSection
        id="free-tables"
        titleKey="app.freeTables.name"
        sources={[
          'FreeTables · src/features/tournaments/FreeTables.tsx',
          'ArmTableModal · src/features/tournaments/components/ArmTableModal.tsx',
          'PublicTables · src/features/public/components/PublicTables.tsx',
        ]}
      >
        <Variant label="FreeTables">
          <FreeTables tournament={showcaseFreeTournament} />
        </Variant>
        <Variant label="FreeTables · fixedPairs">
          <FreeTables tournament={showcaseFreePairsTournament} />
        </Variant>
        <Variant label="OverviewBoard">
          <OverviewBoard tournament={showcaseFreeTournament} />
        </Variant>
        <Variant label="StandingsPodium · StandingsTable">
          <section className="standings-board">
            <StandingsPodium rows={rows} tracksKills={false} freeTables />
            <StandingsTable rows={rows} tracksKills={false} tracksFirstBlood={false} freeTables />
          </section>
        </Variant>
        <Variant label="PublicTables">
          <PublicTables tournament={showcaseFreeTournament} youId="p-elena" />
        </Variant>
        <Variant label="TournamentDuel">
          <TournamentDuel
            tournament={{ ...showcaseDuels[0].tournament, freeTables: true }}
            spot={{ playerId: 'p-ana', rank: 1, points: 3, playerCount: 7 }}
            onChooseDeck={noop}
          />
        </Variant>
      </ShowcaseSection>
    </ShowcaseTournamentProvider>
  );
}
