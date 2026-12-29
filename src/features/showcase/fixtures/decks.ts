import type { Deck } from '@/data/deckRepository';
import { atraxa, krenko, urDragon, yuriko } from '@/lib/decks/sampleCommanders';

export * from '@/lib/decks/sampleCommanders';

/** Los mazos guardados de una cuenta; el último no tiene comandante. */
export const showcaseDecks: Deck[] = [
  ...[atraxa, krenko, yuriko, urDragon].map((item, index) => ({
    id: `deck-${index}`,
    name: ['Atraxa contadores', 'Goblins', 'Ninjas', 'Dragones de cinco colores'][index],
    url: 'https://moxfield.com/decks/showcase',
    commanderName: item.commander,
    commanderImage: item.commanderImage,
    colorIdentity: item.colors,
    createdAt: '2026-10-24T17:30:00.000Z',
  })),
  {
    id: 'deck-none',
    name: 'Precon sin abrir',
    url: 'https://moxfield.com/decks/showcase',
    colorIdentity: '',
    createdAt: '2026-10-24T17:30:00.000Z',
  },
];
