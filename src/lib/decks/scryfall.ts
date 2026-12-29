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
  const card = (await response.json()) as {
    name: string;
    color_identity?: string[];
    image_uris?: { art_crop?: string };
    card_faces?: Array<{ image_uris?: { art_crop?: string } }>;
  };
  const order = 'WUBRG';
  return {
    name: card.name,
    image: card.image_uris?.art_crop ?? card.card_faces?.[0]?.image_uris?.art_crop,
    colors: (card.color_identity ?? [])
      .filter((color) => order.includes(color))
      .sort((a, b) => order.indexOf(a) - order.indexOf(b))
      .join(''),
  };
}

/** Artistas ya consultados, por URL de imagen. */
const artists = new Map<string, string>();

const cardId = (image: string) => image.match(/\/([0-9a-f-]{36})\./)?.[1];
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Scryfall admite 2 de estas consultas por segundo; si se pasa, bloquea 30 segundos. */
const COLLECTION_GAP = 600;
const BLOCKED_PAUSE = 31_000;
const RETRY_PAUSE = 2_000;
const COLLECTION_SIZE = 75;

/** Las consultas de artistas van de una en una, separadas, aunque las pidan varias pantallas. */
let artistQueue: Promise<void> = Promise.resolve();

/** Pide un grupo de artistas. Devuelve cuánto esperar para reintentar, o nada si respondió. */
async function requestArtists(images: string[]): Promise<number | undefined> {
  try {
    const response = await fetch(`${API}/cards/collection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers: images.map((image) => ({ id: cardId(image) })) }),
    });
    if (!response.ok) return response.status === 429 ? BLOCKED_PAUSE : RETRY_PAUSE;
    const body = (await response.json()) as { data?: { id: string; artist?: string }[] };
    const byId = new Map(body.data?.map((card) => [card.id, card.artist]));
    for (const image of images) {
      const artist = byId.get(cardId(image)!);
      if (artist) artists.set(image, artist);
    }
    return undefined;
  } catch {
    return RETRY_PAUSE;
  }
}

/** Consulta los que aún no se conocen, en grupos, con un reintento por grupo. */
async function fetchArtists(images: string[]) {
  const pending = images.filter((image) => !artists.has(image));
  for (let start = 0; start < pending.length; start += COLLECTION_SIZE) {
    const group = pending.slice(start, start + COLLECTION_SIZE);
    const pause = await requestArtists(group);
    if (pause) {
      await wait(pause);
      await requestArtists(group);
    }
    await wait(COLLECTION_GAP);
  }
}

/**
 * Artista de cada recorte de arte. La URL de la imagen lleva el id de la carta, así que se
 * piden todas juntas. Lo que falle queda fuera del resultado y se vuelve a pedir la próxima vez.
 */
export async function loadArtists(images: string[]): Promise<Record<string, string>> {
  const unknown = images.filter((image) => !artists.has(image) && cardId(image));
  if (unknown.length) {
    artistQueue = artistQueue.then(() => fetchArtists(unknown));
    await artistQueue;
  }
  return Object.fromEntries(
    images.flatMap((image) => (artists.has(image) ? [[image, artists.get(image)!]] : [])),
  );
}
