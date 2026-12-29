import type { Player, PlayerDeck } from '@/domain/types';

/** Comandante con lo necesario para dibujar su carta. */
export interface Commander {
  name: string;
  image?: string;
  /** Identidad de color en orden WUBRG. */
  colors: string;
}

/** El comandante de un mazo; sin mazo, o con uno sin comandante, no hay. */
export function deckCommander(deck: PlayerDeck | undefined): Commander | undefined {
  const name = deck?.commander?.trim();
  if (!deck || !name) return undefined;
  return { name, image: deck.commanderImage, colors: deck.colors };
}

/** El comandante con el que se inscribió. */
export const playerCommander = (player: Player | undefined) => deckCommander(player?.deck);

/** Un mismo comandante escrito con otras mayúsculas cuenta como uno. */
export const commanderKey = (commander: Commander) => commander.name.toLocaleLowerCase();

/**
 * Los comandantes de una persona, de la inscripción más antigua a la más reciente, con el
 * principal primero: el que más usó; si empatan, el que más ganó; y si siguen iguales, el último.
 */
export function rankCommanders(entries: { commander: Commander; wins: number }[]): Commander[] {
  const byKey = new Map<
    string,
    { commander: Commander; uses: number; wins: number; last: number }
  >();
  entries.forEach(({ commander, wins }, index) => {
    const current = byKey.get(commanderKey(commander));
    byKey.set(commanderKey(commander), {
      // Una inscripción vieja puede tener el arte que le falta a la última.
      commander: commander.image ? commander : (current?.commander ?? commander),
      uses: (current?.uses ?? 0) + 1,
      wins: (current?.wins ?? 0) + wins,
      last: index,
    });
  });
  return [...byKey.values()]
    .sort((a, b) => b.uses - a.uses || b.wins - a.wins || b.last - a.last)
    .map((entry) => entry.commander);
}
