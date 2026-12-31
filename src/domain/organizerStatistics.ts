import { commanderKey, playerCommander, rankCommanders, type Commander } from '@/domain/commanders';
import { playedPods, standingPlayers } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import { finishedAt } from '@/domain/tournamentDates';
import type { Player, Standing, Tournament } from '@/domain/types';
import { podDuration } from '@/domain/timing';
import {
  countWinMethods,
  enabledWinMethods,
  type WinMethod,
  type WinMethodCount,
} from '@/domain/winMethods';

/** Torneo finalizado con su ganador (o ganadores, si empatan en el primer lugar). */
export interface Champion {
  tournament: Tournament;
  winners: Standing[];
  /** Torneos finalizados que ganó en total el primero de los ganadores. */
  titles: number;
  /** Fin de la última ronda; si no hay tiempos registrados, la creación del torneo. */
  finishedAt: string;
}

/** Jugador que vuelve a los torneos del organizador. */
export interface RegularPlayer {
  key: string;
  /** Su inscripción más reciente (nombre y foto actuales). */
  player: Player;
  tournaments: number;
  /** Torneos finalizados que ganó. */
  titles: number;
  wins: number;
  draws: number;
  losses: number;
  /** El que más usó en estos torneos (ver `rankCommanders`). */
  commander?: Commander;
  /** Cuántos comandantes distintos usó además del principal. */
  otherCommanders: number;
}

export interface CommanderStatistic extends Commander {
  /** Inscripciones que eligieron este comandante. */
  registrations: number;
  /** Mesas jugadas con resultado. */
  tables: number;
  wins: number;
  draws: number;
  losses: number;
  /** Porcentaje (0-100) con empates a medias; sin mesas decididas no hay porcentaje. */
  winRate?: number;
  /** Con pocas victorias anotadas no dice nada, así que falta. */
  winMethod?: CommanderWinMethod;
}

/** Forma con la que más gana un comandante, en los torneos que registran la forma de victoria. */
export interface CommanderWinMethod {
  method: WinMethod;
  /** Victorias con esa forma. */
  wins: number;
  /** Victorias con forma anotada (de cualquier forma). */
  total: number;
}

export interface OrganizerStatistics {
  tournaments: number;
  active: number;
  finished: number;
  /** Personas distintas: por cuenta vinculada o, si no tiene, por nombre. */
  players: number;
  rounds: number;
  tables: number;
  champions: Champion[];
  regulars: RegularPlayer[];
  commanders: CommanderStatistic[];
  /** Victorias por forma en todos los torneos que la registran. */
  winMethods: WinMethodCount[];
}

const CHAMPIONS = 3;
const REGULARS = 5;
const COMMANDERS = 8;
/** Con menos victorias anotadas, la forma favorita de un comandante no dice nada. */
const MIN_COMMANDER_METHOD_WINS = 2;

/** Una misma persona en varios torneos: su cuenta, o su nombre si es un participante manual. */
export function playerIdentity(player: Player) {
  return player.profileId
    ? `profile:${player.profileId}`
    : `name:${player.name.trim().toLocaleLowerCase()}`;
}

const winRate = (wins: number, draws: number, losses: number) => {
  const decided = wins + draws + losses;
  return decided ? Math.round(((wins + draws * 0.5) / decided) * 100) : undefined;
};

/** Estadísticas de todos los torneos de un organizador, sin consultar la base. */
export function organizerStatistics(tournaments: Tournament[]): OrganizerStatistics {
  const rowsByTournament = new Map(
    tournaments.map((tournament) => [tournament.id, standings(tournament)]),
  );

  const champions = tournaments
    .filter((tournament) => tournament.status === 'finalizado')
    .map((tournament) => ({
      tournament,
      finishedAt: finishedAt(tournament),
      winners: rowsByTournament
        .get(tournament.id)!
        .filter((row) => row.rank === 1 && row.roundsPlayed > 0),
    }))
    .filter((champion) => champion.winners.length > 0)
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  const titleKeys = new Map<string, number>();
  for (const champion of champions)
    for (const winner of champion.winners.flatMap(standingPlayers)) {
      const key = playerIdentity(winner);
      titleKeys.set(key, (titleKeys.get(key) ?? 0) + 1);
    }
  const titlesOf = (player: Player) => titleKeys.get(playerIdentity(player)) ?? 0;

  // Del más antiguo al más reciente: la última inscripción deja el nombre y la foto actuales.
  const chronological = [...tournaments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const regulars = new Map<
    string,
    Omit<RegularPlayer, 'commander' | 'otherCommanders'> & {
      decks: { commander: Commander; wins: number }[];
    }
  >();
  const commanders = new Map<string, CommanderStatistic>();
  for (const tournament of chronological) {
    // Con parejas fijas, el puesto es de las dos personas.
    const rows = new Map(
      rowsByTournament
        .get(tournament.id)!
        .flatMap((row) => standingPlayers(row).map((player) => [player.id, row] as const)),
    );
    const seen = new Set<string>();
    for (const player of tournament.players) {
      const key = playerIdentity(player);
      const row = rows.get(player.id);
      const regular = regulars.get(key) ?? {
        key,
        player,
        tournaments: 0,
        titles: titlesOf(player),
        wins: 0,
        draws: 0,
        losses: 0,
        decks: [],
      };
      regular.player = player;
      // Dos inscripciones con el mismo nombre en un torneo cuentan como un solo torneo.
      if (!seen.has(key)) regular.tournaments += 1;
      seen.add(key);
      regular.wins += row?.wins ?? 0;
      regular.draws += row?.draws ?? 0;
      regular.losses += row?.losses ?? 0;
      regulars.set(key, regular);

      const commander = playerCommander(player);
      if (!commander) continue;
      regular.decks.push({ commander, wins: row?.wins ?? 0 });
      const entry = commanders.get(commanderKey(commander)) ?? {
        ...commander,
        registrations: 0,
        tables: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      };
      entry.registrations += 1;
      entry.tables += row?.roundsPlayed ?? 0;
      entry.wins += row?.wins ?? 0;
      entry.draws += row?.draws ?? 0;
      entry.losses += row?.losses ?? 0;
      commanders.set(commanderKey(commander), entry);
    }
  }

  // Forma de victoria: solo torneos que la registran y rondas terminadas.
  const methodWins: Array<{ method: WinMethod; seconds?: number }> = [];
  const commanderMethods = new Map<string, WinMethod[]>();
  for (const tournament of tournaments) {
    if (!tournament.tracksWinMethod) continue;
    const enabled = enabledWinMethods(tournament.winMethods);
    const players = new Map(tournament.players.map((player) => [player.id, player]));
    for (const round of tournament.rounds) {
      if (round.status !== 'completada') continue;
      for (const pod of round.pods) {
        const duration = podDuration(round, pod);
        // La pareja que gana cuenta una vez; el comandante de cada uno, por su lado.
        const counted = new Set<WinMethod>();
        for (const result of pod.results ?? []) {
          if (result.outcome !== 'win' || !result.winMethod || !enabled.includes(result.winMethod))
            continue;
          if (!counted.has(result.winMethod))
            methodWins.push({
              method: result.winMethod,
              seconds: duration === undefined ? undefined : Math.round(duration / 1000),
            });
          counted.add(result.winMethod);
          const commander = playerCommander(players.get(result.playerId));
          if (!commander) continue;
          const key = commanderKey(commander);
          commanderMethods.set(key, [...(commanderMethods.get(key) ?? []), result.winMethod]);
        }
      }
    }
  }
  const favoriteMethod = (commander: Commander): CommanderWinMethod | undefined => {
    const methods = commanderMethods.get(commanderKey(commander)) ?? [];
    if (methods.length < MIN_COMMANDER_METHOD_WINS) return undefined;
    const [top] = countWinMethods(methods.map((method) => ({ method })));
    return { method: top.method, wins: top.wins, total: methods.length };
  };

  return {
    winMethods: countWinMethods(methodWins),
    tournaments: tournaments.length,
    active: tournaments.filter((tournament) => tournament.status === 'activo').length,
    finished: tournaments.filter((tournament) => tournament.status === 'finalizado').length,
    players: regulars.size,
    // En mesas libres cada mesa es una ronda por dentro: solo cuentan como mesas.
    rounds: tournaments
      .filter((tournament) => !tournament.freeTables)
      .flatMap((tournament) => tournament.rounds.filter((round) => round.status === 'completada'))
      .length,
    tables: tournaments
      .flatMap((tournament) =>
        tournament.rounds
          .filter((round) => round.status === 'completada')
          .map((round) => playedPods(tournament, round.pods).length),
      )
      .reduce((total, tables) => total + tables, 0),
    champions: champions
      .slice(0, CHAMPIONS)
      .map((champion) => ({ ...champion, titles: titlesOf(champion.winners[0].player) })),
    regulars: [...regulars.values()]
      .sort(
        (a, b) =>
          b.tournaments - a.tournaments ||
          b.titles - a.titles ||
          b.wins - a.wins ||
          a.player.name.localeCompare(b.player.name),
      )
      .slice(0, REGULARS)
      .map(({ decks, ...regular }) => {
        const [commander, ...others] = rankCommanders(decks);
        return { ...regular, commander, otherCommanders: others.length };
      }),
    commanders: [...commanders.values()]
      .map((entry) => ({ ...entry, winRate: winRate(entry.wins, entry.draws, entry.losses) }))
      .sort(
        (a, b) =>
          b.registrations - a.registrations || b.tables - a.tables || a.name.localeCompare(b.name),
      )
      .slice(0, COMMANDERS)
      .map((entry) => ({ ...entry, winMethod: favoriteMethod(entry) })),
  };
}
