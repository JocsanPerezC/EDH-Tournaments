import { PodCard } from '@/components/tournament/PodCard';
import { RestingPair } from '@/components/tournament/RestingPair';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { podSides, playedPods, restingPlayers } from '@/domain/pairs';
import { playerSpot } from '@/domain/playerSpot';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';
import { TournamentDuel } from '@/features/player/components/TournamentDuel';
import { PublicRound } from '@/features/public/components/PublicRound';
import { showcaseDuels } from '@/features/showcase/fixtures/players';
import { showcasePairsTournament as tournament } from '@/features/showcase/fixtures/tournaments';
import { ShowcaseTournamentProvider } from '@/features/showcase/providers';
import { noop } from '@/features/showcase/sections/noop';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { DraftPairTable } from '@/features/tournaments/components/DraftPairTable';
import { PairsBoard } from '@/features/tournaments/components/PairsBoard';

const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
const [, round] = tournament.rounds;
const tables = playedPods(tournament, round.pods);
/** Antes de la primera ronda: tres parejas armadas y cuatro personas sin pareja. */
const arriving: Tournament = {
  ...tournament,
  rounds: [],
  players: tournament.players.map((player, index) =>
    index < 6 ? player : { ...player, pairId: undefined },
  ),
};
const swap = { onSelect: noop, onDrag: noop, onSwap: noop };

/** Dual Commander con parejas fijas: de armarlas a la clasificación. */
export function PairsSection() {
  const rows = standings(tournament);
  return (
    <ShowcaseTournamentProvider>
      <ShowcaseSection
        id="pairs"
        titleKey="app.pairs.title"
        sources={[
          'PairsBoard, DraftPairTable · src/features/tournaments/components/',
          'PodPairEntry, RestingPair, PairFaces · src/components/tournament/',
        ]}
      >
        <Variant label="PairsBoard">
          <PairsBoard
            tournament={arriving}
            matches={() => true}
            addedIds={[]}
            onPair={noop}
            onRandom={noop}
            onSeparate={noop}
            onEdit={noop}
            onToggle={noop}
            onDelete={noop}
          />
        </Variant>
        <Variant label="DraftPairTable · RestingPair">
          <div className="rounds-deck__tables">
            {tables.map((pod, index) => (
              <DraftPairTable
                key={pod.id}
                pod={pod}
                sides={podSides(tournament, pod)!}
                round={{ ...round, status: 'borrador' }}
                names={names}
                players={players}
                swap={index ? { ...swap, moving: pod.playerIds[0] } : swap}
              />
            ))}
          </div>
          <RestingPair players={restingPlayers(tournament, round)} />
        </Variant>
        <Variant label="PodCard" className="showcase-pods">
          <div className="rounds-deck__tables">
            {tables.map((pod, index) => (
              <PodCard
                key={pod.id}
                tournamentId={tournament.id}
                roundId={round.id}
                pod={pod}
                names={names}
                players={players}
                readOnly={false}
                editable
                roundStartedAt={round.startedAt}
                format={tournament.format}
                sides={podSides(tournament, pod)}
                tracksKills={index > 0}
                tracksFirstBlood={index > 0}
              />
            ))}
          </div>
        </Variant>
        <Variant label="StandingsPodium · StandingsTable">
          <section className="standings-board">
            <StandingsPodium rows={rows} tracksKills={false} />
            <StandingsTable
              rows={rows}
              tracksKills={false}
              tracksFirstBlood={false}
              youId={tournament.players[1].id}
            />
          </section>
        </Variant>
        <Variant label="PublicRound" className="showcase-public-round">
          <PublicRound tournament={tournament} round={round} youId={tournament.players[0].id} />
        </Variant>
        <Variant label="TournamentDuel" className="showcase-duel">
          {[0, 6].map((index) => (
            <TournamentDuel
              key={index}
              tournament={{
                ...showcaseDuels[0].tournament,
                name: tournament.name,
                format: tournament.format,
              }}
              spot={playerSpot(tournament, tournament.players[index].name)}
              onChooseDeck={noop}
            />
          ))}
        </Variant>
      </ShowcaseSection>
    </ShowcaseTournamentProvider>
  );
}
