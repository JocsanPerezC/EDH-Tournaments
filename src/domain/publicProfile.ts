import type { PlayerDeck } from '@/domain/types';

/** Visibilidad del perfil de una cuenta; coincide con `profiles.profile_visibility`. */
export const PROFILE_VISIBILITIES = ['private', 'friends', 'public'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

/** Un torneo del historial del perfil público, con el mazo con el que se inscribió. */
export type ProfileTournament = {
  id: string;
  name: string;
  format: string;
  publicSlug: string;
  createdAt: string;
  playerCount: number;
  position: number;
  /** Falso mientras el torneo sigue en juego: la posición es provisional. */
  isFinal: boolean;
  roundsPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  kills: number;
  deck?: PlayerDeck;
};

/**
 * Totales del perfil a partir del historial, igual que `get_my_player_statistics`: los podios
 * solo cuentan en torneos terminados (finalizados o con todas sus rondas completadas).
 */
export function profileStatistics(history: ProfileTournament[]) {
  const sum = (key: 'roundsPlayed' | 'wins' | 'losses' | 'draws' | 'points' | 'kills') =>
    history.reduce((total, entry) => total + entry[key], 0);
  return {
    tournamentsPlayed: history.length,
    roundsPlayed: sum('roundsPlayed'),
    wins: sum('wins'),
    losses: sum('losses'),
    draws: sum('draws'),
    points: sum('points'),
    kills: sum('kills'),
    podiums: history.filter((entry) => entry.isFinal && entry.position <= 3).length,
  };
}

/** Como en la clasificación: el empate vale media victoria. Sin mesas decididas, no hay. */
export function winRate({ wins, draws, losses }: Record<'wins' | 'draws' | 'losses', number>) {
  const decided = wins + draws + losses;
  return decided ? Math.round(((wins + draws * 0.5) / decided) * 100) : undefined;
}

export type ProfileCommander = {
  name: string;
  image?: string;
  colors: string;
  tournaments: number;
  wins: number;
  draws: number;
  losses: number;
  roundsPlayed: number;
  winRate?: number;
};

/**
 * Comandantes con los que jugó, a partir del mazo de cada inscripción: el más jugado primero y,
 * si empatan, el que más ganó. Las inscripciones sin comandante no cuentan.
 */
export function profileCommanders(history: ProfileTournament[]): ProfileCommander[] {
  const byName = new Map<string, ProfileCommander>();
  // El historial llega del más reciente al más antiguo: la imagen y colores son los últimos usados.
  for (const entry of history) {
    const name = entry.deck?.commander?.trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const current = byName.get(key) ?? {
      name,
      image: entry.deck?.commanderImage,
      colors: entry.deck?.colors ?? '',
      tournaments: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      roundsPlayed: 0,
    };
    current.tournaments += 1;
    current.wins += entry.wins;
    current.draws += entry.draws;
    current.losses += entry.losses;
    current.roundsPlayed += entry.roundsPlayed;
    byName.set(key, current);
  }
  for (const commander of byName.values()) commander.winRate = winRate(commander);
  return [...byName.values()].sort(
    (a, b) => b.tournaments - a.tournaments || b.wins - a.wins || a.name.localeCompare(b.name),
  );
}

/**
 * Últimas rondas (de la más reciente a la más antigua) agrupadas por torneo, con su fecha y el
 * mazo. Las rondas solo traen el nombre: si varios torneos se llaman igual no se adivina cuál es,
 * así que queda sin fecha, y con mazo solo si en todos se usó el mismo comandante.
 */
export function recentByTournament<Round extends { tournamentName: string; roundNumber: number }>(
  recent: Round[],
  history: ProfileTournament[],
) {
  const groups: { name: string; createdAt?: string; deck?: PlayerDeck; rounds: Round[] }[] = [];
  for (const round of recent) {
    const last = groups.at(-1);
    // Si el número de ronda no baja, es otro torneo con el mismo nombre.
    if (
      last?.name === round.tournamentName &&
      last.rounds.at(-1)!.roundNumber > round.roundNumber
    ) {
      last.rounds.push(round);
      continue;
    }
    const played = history.filter((entry) => entry.name === round.tournamentName);
    const [first] = played;
    const sameDeck = played.every((entry) => entry.deck?.commander === first.deck?.commander);
    groups.push({
      name: round.tournamentName,
      createdAt: played.length === 1 ? first.createdAt : undefined,
      deck: sameDeck ? first?.deck : undefined,
      rounds: [round],
    });
  }
  return groups;
}
