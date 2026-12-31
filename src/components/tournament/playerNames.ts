import type { Player } from '@/domain/types';
import i18n from '@/i18n';

/** «Jocsan y Valeska», en el idioma de la interfaz. */
export const joinNames = (names: string[]) =>
  new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(names);

export const playerNames = (players: Player[]) => joinNames(players.map((player) => player.name));
