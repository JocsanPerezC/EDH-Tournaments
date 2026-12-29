import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const id = (digit: string) => `${digit.repeat(8)}-0000-4000-8000-000000000000`;
const image = (digit: string) => `https://cards.scryfall.io/art_crop/front/1/1/${id(digit)}.jpg?1`;
const reply = (...digits: string[]) =>
  Response.json({ data: digits.map((digit) => ({ id: id(digit), artist: `Artista ${digit}` })) });

describe('Artistas de las cartas', () => {
  const request = vi.fn<typeof fetch>();
  let loadArtists: (images: string[]) => Promise<Record<string, string>>;
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', request.mockReset());
    vi.resetModules(); // Cada prueba empieza sin artistas guardados.
    ({ loadArtists } = await import('@/lib/decks/scryfall'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('los recuerda: no vuelve a preguntar por una carta conocida', async () => {
    request.mockResolvedValueOnce(reply('1'));
    const first = loadArtists([image('1')]);
    await vi.runAllTimersAsync();
    expect(await first).toEqual({ [image('1')]: 'Artista 1' });
    expect(await loadArtists([image('1')])).toEqual({ [image('1')]: 'Artista 1' });
    expect(request).toHaveBeenCalledOnce();
  });

  it('si Scryfall bloquea por exceso, espera y lo intenta de nuevo', async () => {
    request
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(reply('1'));
    const result = loadArtists([image('1')]);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(request).toHaveBeenCalledOnce();
    await vi.runAllTimersAsync();
    expect(await result).toEqual({ [image('1')]: 'Artista 1' });
  });

  it('si falla dos veces lo deja fuera, y la próxima vez vuelve a preguntar', async () => {
    request.mockRejectedValueOnce(new Error('red')).mockRejectedValueOnce(new Error('red'));
    const failed = loadArtists([image('1')]);
    await vi.runAllTimersAsync();
    expect(await failed).toEqual({});
    request.mockResolvedValueOnce(reply('1'));
    const again = loadArtists([image('1')]);
    await vi.runAllTimersAsync();
    expect(await again).toEqual({ [image('1')]: 'Artista 1' });
  });

  it('separa las consultas que piden varias pantallas a la vez', async () => {
    request.mockResolvedValueOnce(reply('1')).mockResolvedValueOnce(reply('2'));
    const both = Promise.all([loadArtists([image('1')]), loadArtists([image('2')])]);
    await vi.advanceTimersByTimeAsync(500);
    expect(request).toHaveBeenCalledOnce();
    await vi.runAllTimersAsync();
    expect(await both).toEqual([{ [image('1')]: 'Artista 1' }, { [image('2')]: 'Artista 2' }]);
  });
});

describe('Arte de un comandante por su nombre', () => {
  it('lo pide por el frente en las de doble cara, y deja fuera lo que no existe', async () => {
    vi.useFakeTimers();
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(
      Response.json({
        data: [
          { name: 'Krenko, Mob Boss', image_uris: { art_crop: 'krenko.jpg' } },
          { name: 'Esika // Bridge', card_faces: [{ image_uris: { art_crop: 'esika.jpg' } }, {}] },
        ],
      }),
    );
    vi.stubGlobal('fetch', request);
    vi.resetModules();
    try {
      const { loadCommanderArt } = await import('@/lib/decks/scryfall');
      const names = ['Krenko, Mob Boss', 'Esika // Bridge', 'Inventado'];
      const result = loadCommanderArt(names);
      await vi.runAllTimersAsync();
      expect(await result).toEqual({
        'Krenko, Mob Boss': 'krenko.jpg',
        'Esika // Bridge': 'esika.jpg',
      });
      expect(JSON.parse(String(request.mock.calls[0][1]?.body)).identifiers).toEqual([
        { name: 'Krenko, Mob Boss' },
        { name: 'Esika' },
        { name: 'Inventado' },
      ]);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
