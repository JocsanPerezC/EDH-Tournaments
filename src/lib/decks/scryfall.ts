// Búsqueda de comandantes en Scryfall (API pública, sin clave). Pide no superar ~10
// solicitudes por segundo, por eso quien la use debe esperar a que se deje de escribir.
const API = 'https://api.scryfall.com';

export type ScryfallCommander = {
  name: string;
  /** Recorte del arte de la carta, sin marco. */
  image?: string;
  /** Identidad de color en orden WUBRG, por ejemplo "WUBG". */
  colors: string;
};

type CardArtwork = {
  name: string;
  image_uris?: { art_crop?: string };
  card_faces?: Array<{ image_uris?: { art_crop?: string } }>;
};
/** El arte de la carta; en una de doble cara, el del frente. */
const artCrop = (card: CardArtwork) =>
  card.image_uris?.art_crop ?? card.card_faces?.[0]?.image_uris?.art_crop;

/** Nombres de cartas que empiezan como lo escrito (solo legendarias, que pueden comandar). */
export async function searchCommanders(query: string, signal?: AbortSignal) {
  const text = query.trim();
  if (text.length < 2) return [];
  const params = new URLSearchParams({ q: `${text} is:commander`, order: 'edhrec' });
  const response = await fetch(`${API}/cards/search?${params}`, { signal });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error('scryfall');
  const body = (await response.json()) as { data?: Array<{ name: string }> };
  return [...new Set((body.data ?? []).map((card) => card.name))].slice(0, 8);
}

/** Datos para mostrar un comandante: nombre exacto, arte e identidad de color. */
export async function getCommander(name: string): Promise<ScryfallCommander> {
  const response = await fetch(`${API}/cards/named?${new URLSearchParams({ exact: name })}`);
  if (!response.ok) throw new Error('scryfall');
  const card = (await response.json()) as CardArtwork & { color_identity?: string[] };
  const order = 'WUBRG';
  return {
    name: card.name,
    image: artCrop(card),
    colors: (card.color_identity ?? [])
      .filter((color) => order.includes(color))
      .sort((a, b) => order.indexOf(a) - order.indexOf(b))
      .join(''),
  };
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Scryfall admite 2 de estas consultas por segundo; si se pasa, bloquea 30 segundos. */
const COLLECTION_GAP = 600;
const BLOCKED_PAUSE = 31_000;
const RETRY_PAUSE = 2_000;
const COLLECTION_SIZE = 75;

type CollectionCard = CardArtwork & { id: string; artist?: string };
/** Una consulta de varias cartas: cómo se pide cada una y qué se guarda de la respuesta. */
type Collection = {
  identify: (key: string) => { id?: string } | { name: string };
  save: (cards: CollectionCard[], keys: string[]) => void;
  known: Map<string, string>;
};

/** Las consultas de cartas van de una en una, separadas, aunque las pidan varias pantallas. */
let collectionQueue: Promise<void> = Promise.resolve();

/** Pide un grupo de cartas. Devuelve cuánto esperar para reintentar, o nada si respondió. */
async function requestGroup(keys: string[], collection: Collection): Promise<number | undefined> {
  try {
    const response = await fetch(`${API}/cards/collection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers: keys.map(collection.identify) }),
    });
    if (!response.ok) return response.status === 429 ? BLOCKED_PAUSE : RETRY_PAUSE;
    const body = (await response.json()) as { data?: CollectionCard[] };
    collection.save(body.data ?? [], keys);
    return undefined;
  } catch {
    return RETRY_PAUSE;
  }
}

/** Consulta las que aún no se conocen, en grupos, con un reintento por grupo. */
async function fetchCollection(keys: string[], collection: Collection) {
  const pending = keys.filter((key) => !collection.known.has(key));
  for (let start = 0; start < pending.length; start += COLLECTION_SIZE) {
    const group = pending.slice(start, start + COLLECTION_SIZE);
    const pause = await requestGroup(group, collection);
    if (pause) {
      await wait(pause);
      await requestGroup(group, collection);
    }
    await wait(COLLECTION_GAP);
  }
}

/** Lo conocido de cada clave. Lo que falle queda fuera y se vuelve a pedir la próxima vez. */
async function loadCollection(keys: string[], unknown: string[], collection: Collection) {
  if (unknown.length) {
    collectionQueue = collectionQueue.then(() => fetchCollection(unknown, collection));
    await collectionQueue;
  }
  return Object.fromEntries(
    keys.flatMap((key) => (collection.known.has(key) ? [[key, collection.known.get(key)!]] : [])),
  );
}

/** Artistas ya consultados, por URL de imagen. */
const artists = new Map<string, string>();
const cardId = (image: string) => image.match(/\/([0-9a-f-]{36})\./)?.[1];

/**
 * Artista de cada recorte de arte. La URL de la imagen lleva el id de la carta, así que se
 * piden todas juntas.
 */
export function loadArtists(images: string[]): Promise<Record<string, string>> {
  const unknown = images.filter((image) => !artists.has(image) && cardId(image));
  return loadCollection(images, unknown, {
    known: artists,
    identify: (image) => ({ id: cardId(image) }),
    save: (cards, keys) => {
      const byId = new Map(cards.map((card) => [card.id, card.artist]));
      for (const image of keys) {
        const artist = byId.get(cardId(image)!);
        if (artist) artists.set(image, artist);
      }
    },
  });
}

/** Artes ya consultados, por nombre de comandante. */
const commanderArt = new Map<string, string>();
/** Scryfall busca las cartas de doble cara solo por el nombre del frente. */
const frontName = (name: string) => name.split(' // ')[0].trim();

/** Arte de cada comandante por su nombre, para donde solo se conoce el nombre. */
export function loadCommanderArt(names: string[]): Promise<Record<string, string>> {
  const unknown = names.filter((name) => !commanderArt.has(name));
  return loadCollection(names, unknown, {
    known: commanderArt,
    identify: (name) => ({ name: frontName(name) }),
    save: (cards, keys) => {
      const byName = new Map(cards.map((card) => [frontName(card.name).toLowerCase(), card]));
      for (const name of keys) {
        const card = byName.get(frontName(name).toLowerCase());
        const image = card && artCrop(card);
        if (image) commanderArt.set(name, image);
      }
    },
  });
}
