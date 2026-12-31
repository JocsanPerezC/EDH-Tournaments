import { hasCompletePodOutcomes, isValidPodResult, standings } from '@/domain/scoring';
import { isBye, partnerOf, playedPods, ranksByPlayer } from '@/domain/pairs';
import { podDuration } from '@/domain/timing';
import type { Player, ResultOutcome, Tournament } from '@/domain/types';
import {
  type PlayerHighlight,
  type TableStatistic,
  type TableHighlight,
  type TournamentStatistics,
  type RecordKey,
  POSITIVE_RECORDS,
  recordStatus,
} from '@/domain/statisticsRecords';

function tournamentFigure(
  statistics: TournamentStatistics,
  ranks: Record<string, number>,
): { player: Player; titles: RecordKey[] } | undefined {
  const titles = new Map<string, { player: Player; titles: RecordKey[] }>();
  for (const key of POSITIVE_RECORDS) {
    if (recordStatus(statistics, key) !== 'notable') continue;
    for (const player of (statistics[key] as PlayerHighlight).players) {
      const entry = titles.get(player.id) ?? { player, titles: [] };
      entry.titles.push(key);
      titles.set(player.id, entry);
    }
  }
  return [...titles.values()].sort(
    (first, second) =>
      second.titles.length - first.titles.length ||
      (ranks[first.player.id] ?? Infinity) - (ranks[second.player.id] ?? Infinity),
  )[0];
}

function playerHighlight(players: Player[], values: Record<string, number>): PlayerHighlight {
  const value = Math.max(0, ...players.map((player) => values[player.id] ?? 0));
  return { value, players: value ? players.filter((player) => values[player.id] === value) : [] };
}

function tableHighlight(
  tables: TableStatistic[],
  value: number,
  predicate: (table: TableStatistic) => boolean,
): TableHighlight {
  return { value, tables: tables.filter(predicate) };
}

export function tournamentStatistics(tournament: Tournament): TournamentStatistics {
  const tracksKills = tournament.tracksKills !== false;
  const tracksFirstBlood = tournament.tracksFirstBlood === true;
  const completedRounds = tournament.rounds
    .filter((round) => round.status === 'completada')
    .sort((first, second) => first.number - second.number);
  const playersById = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const kills = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const firstBloods = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const attendance = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const wins = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const losses = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const draws = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const bestScores = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const playerPoints = Object.fromEntries(
    tournament.players.map((player) => [player.id, [] as number[]]),
  );
  const winStreak = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const lossStreak = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const longestWinStreak = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const longestLossStreak = Object.fromEntries(tournament.players.map((player) => [player.id, 0]));
  const rivalries = new Map<string, number>();
  const tableStats: TableStatistic[] = [];

  for (const round of completedRounds) {
    const outcomes = new Map<string, ResultOutcome>();
    // La pareja que descansa estuvo, pero no jugó: no cuenta para los récords ni corta una racha.
    const resting = new Set(
      round.pods.filter((pod) => isBye(tournament, pod)).flatMap((pod) => pod.playerIds),
    );
    for (const playerId of resting) attendance[playerId] = (attendance[playerId] ?? 0) + 1;
    for (const pod of playedPods(tournament, round.pods)) {
      for (const playerId of pod.playerIds) attendance[playerId] = (attendance[playerId] ?? 0) + 1;
      for (let index = 0; index < pod.playerIds.length; index++)
        for (let next = index + 1; next < pod.playerIds.length; next++) {
          if (partnerOf(tournament, pod.playerIds[index])?.id === pod.playerIds[next]) continue;
          const key = [pod.playerIds[index], pod.playerIds[next]].sort().join('|');
          rivalries.set(key, (rivalries.get(key) ?? 0) + 1);
        }
      if (isValidPodResult(pod, tracksKills)) {
        const results = pod.results ?? [];
        const points = results.map((result) => result.points);
        tableStats.push({
          roundNumber: round.number,
          tableNumber: pod.number,
          players: pod.playerIds.flatMap((playerId) =>
            playersById[playerId] ? [playersById[playerId]] : [],
          ),
          seats: results
            .flatMap((result) =>
              playersById[result.playerId]
                ? [
                    {
                      player: playersById[result.playerId],
                      points: result.points,
                      kills: tracksKills ? result.kills : 0,
                      outcome: result.outcome,
                    },
                  ]
                : [],
            )
            .sort((first, second) => second.points - first.points),
          pointDifference: Math.max(...points) - Math.min(...points),
          kills: tracksKills ? results.reduce((total, result) => total + result.kills, 0) : 0,
        });
        for (const result of results) {
          kills[result.playerId] = (kills[result.playerId] ?? 0) + (tracksKills ? result.kills : 0);
          firstBloods[result.playerId] =
            (firstBloods[result.playerId] ?? 0) + (tracksFirstBlood && result.firstBlood ? 1 : 0);
          bestScores[result.playerId] = Math.max(bestScores[result.playerId] ?? 0, result.points);
          playerPoints[result.playerId] = [...(playerPoints[result.playerId] ?? []), result.points];
        }
      }
      if (hasCompletePodOutcomes(pod, tracksKills))
        for (const result of pod.results ?? []) {
          outcomes.set(result.playerId, result.outcome!);
          if (result.outcome === 'win') wins[result.playerId] = (wins[result.playerId] ?? 0) + 1;
          else if (result.outcome === 'loss')
            losses[result.playerId] = (losses[result.playerId] ?? 0) + 1;
          else draws[result.playerId] = (draws[result.playerId] ?? 0) + 1;
        }
    }
    for (const player of tournament.players) {
      const outcome = outcomes.get(player.id);
      // En mesas libres, la mesa de otros no corta la racha de quien no estaba en ella.
      if ((tournament.freeTables && !outcome) || resting.has(player.id)) continue;
      winStreak[player.id] = outcome === 'win' ? winStreak[player.id] + 1 : 0;
      lossStreak[player.id] = outcome === 'loss' ? lossStreak[player.id] + 1 : 0;
      longestWinStreak[player.id] = Math.max(longestWinStreak[player.id], winStreak[player.id]);
      longestLossStreak[player.id] = Math.max(longestLossStreak[player.id], lossStreak[player.id]);
    }
  }

  const rivalryValue = Math.max(0, ...rivalries.values());
  const rivalPairs =
    rivalryValue > 1
      ? [...rivalries.entries()]
          .filter(([, count]) => count === rivalryValue)
          .flatMap(([key]) => {
            const [firstId, secondId] = key.split('|');
            const first = playersById[firstId];
            const second = playersById[secondId];
            return first && second ? [[first, second] as [Player, Player]] : [];
          })
      : [];
  const closestValue = tableStats.length
    ? Math.min(...tableStats.map((table) => table.pointDifference))
    : 0;
  const bloodiestValue = Math.max(0, ...tableStats.map((table) => table.kills));
  const completedTournament = { ...tournament, rounds: completedRounds };
  const currentRanks = ranksByPlayer(standings(completedTournament));
  // Sin rondas no hay una primera foto de la clasificación desde la que remontar.
  const firstRanks =
    completedRounds.length && !tournament.freeTables
      ? ranksByPlayer(standings({ ...tournament, rounds: [completedRounds[0]] }))
      : {};
  const rankGains = Object.fromEntries(
    tournament.players.map((player) => [
      player.id,
      Math.max(0, (firstRanks[player.id] ?? 0) - (currentRanks[player.id] ?? 0)),
    ]),
  );
  const consistencyCandidates = tournament.players.filter(
    (player) => (playerPoints[player.id] ?? []).length > 1,
  );
  const consistencyValue = consistencyCandidates.length
    ? Math.min(
        ...consistencyCandidates.map((player) => {
          const scores = playerPoints[player.id];
          return Math.max(...scores) - Math.min(...scores);
        }),
      )
    : 0;
  const consistencyPlayers = consistencyCandidates.filter((player) => {
    const scores = playerPoints[player.id];
    return Math.max(...scores) - Math.min(...scores) === consistencyValue;
  });
  const bestRoundValue = Math.max(0, ...Object.values(bestScores));

  // Victoria más rápida: la mesa con resultados completos y tiempo registrado que terminó antes.
  const timedWins = completedRounds.flatMap((round) =>
    round.pods.flatMap((pod) => {
      const duration = podDuration(round, pod);
      const winners = (pod.results ?? [])
        .filter((result) => result.outcome === 'win')
        .flatMap((result) => (playersById[result.playerId] ? [playersById[result.playerId]] : []));
      return duration !== undefined && winners.length && hasCompletePodOutcomes(pod)
        ? [
            {
              seconds: Math.round(duration / 1000),
              winners,
              round: round.number,
              table: pod.number,
            },
          ]
        : [];
    }),
  );
  const fastestSeconds = timedWins.length ? Math.min(...timedWins.map((win) => win.seconds)) : 0;
  const fastestTables = timedWins.filter((win) => win.seconds === fastestSeconds);

  const statistics: TournamentStatistics = {
    completedRounds: completedRounds.length,
    freeTables: tournament.freeTables,
    hunter: playerHighlight(tournament.players, kills),
    firstBlood: playerHighlight(tournament.players, firstBloods),
    unstoppable: playerHighlight(tournament.players, longestWinStreak),
    perfectAttendance:
      completedRounds.length && !tournament.freeTables
        ? {
            value: completedRounds.length,
            players: tournament.players.filter(
              (player) => attendance[player.id] === completedRounds.length,
            ),
          }
        : { value: 0, players: [] },
    rivals: { value: rivalPairs.length ? rivalryValue : 0, pairs: rivalPairs },
    closestTable: tableStats.length
      ? tableHighlight(tableStats, closestValue, (table) => table.pointDifference === closestValue)
      : { value: 0, tables: [] },
    comeback: playerHighlight(tournament.players, rankGains),
    drawRoyalty: playerHighlight(tournament.players, draws),
    bestRound: {
      ...playerHighlight(tournament.players, bestScores),
      rounds: bestRoundValue
        ? [
            ...new Set(
              completedRounds.flatMap((round) =>
                playedPods(tournament, round.pods).flatMap((pod) =>
                  (pod.results ?? [])
                    .filter((result) => result.points === bestRoundValue)
                    .map(() => round.number),
                ),
              ),
            ),
          ]
        : [],
    },
    bloodiestTable: bloodiestValue
      ? tableHighlight(tableStats, bloodiestValue, (table) => table.kills === bloodiestValue)
      : { value: 0, tables: [] },
    punchingBag: playerHighlight(tournament.players, losses),
    losingStreak: playerHighlight(tournament.players, longestLossStreak),
    constant: {
      value: consistencyPlayers.length ? consistencyValue : 0,
      players: consistencyPlayers,
      scores: consistencyPlayers.length ? playerPoints[consistencyPlayers[0].id] : [],
    },
    tableHead: playerHighlight(tournament.players, wins),
    fastestWin: {
      value: fastestSeconds,
      players: [
        ...new Map(
          fastestTables.flatMap((win) => win.winners).map((player) => [player.id, player]),
        ).values(),
      ],
      tables: fastestTables.map((win) => ({ roundNumber: win.round, tableNumber: win.table })),
    },
  };
  const figure = tournamentFigure(statistics, currentRanks);
  if (figure) {
    const { id } = figure.player;
    statistics.figure = { ...figure, wins: wins[id], draws: draws[id], losses: losses[id] };
  }
  return statistics;
}
