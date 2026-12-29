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
