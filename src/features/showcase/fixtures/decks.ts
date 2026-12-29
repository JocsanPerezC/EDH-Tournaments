import type { Deck } from '@/data/deckRepository';
import type { PlayerDeck } from '@/domain/types';

const deck = (commander: string, colors: string, art: string): PlayerDeck => ({
  name: commander,
  url: '',
  commander,
  commanderImage: `https://cards.scryfall.io/art_crop/front/${art}`,
  colors,
});

export const atraxa = deck(
  "Atraxa, Praetors' Voice",
  'WUBG',
  'd/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1783930136',
);
export const krenko = deck(
  'Krenko, Mob Boss',
  'R',
  '8/2/824b2d73-2151-4e5e-9f05-8f63e2bdcaa9.jpg?1783909065',
);
export const urDragon = deck(
  'The Ur-Dragon',
  'WUBRG',
  '1/0/10d42b35-844f-4a64-9981-c6118d45e826.jpg?1783915607',
);
export const meren = deck(
  'Meren of Clan Nel Toth',
  'BG',
  '5/0/508b1442-bf2c-4ad6-9bcf-bd894e081ab6.jpg?1783907026',
);
export const kinnan = deck(
  'Kinnan, Bonder Prodigy',
  'UG',
  '6/3/63cda4a0-0dff-4edb-ae67-a2b7e2971350.jpg?1783931023',
);
export const yuriko = deck(
  "Yuriko, the Tiger's Shadow",
  'UB',
  'f/e/fe9be3e0-076c-4703-9750-2a6b0a178bc9.jpg?1791803568',
);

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
