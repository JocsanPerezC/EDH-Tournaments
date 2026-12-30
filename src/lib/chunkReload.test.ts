import { expect, it } from 'vitest';
import { inBackground, loadingInBackground } from '@/lib/chunkReload';

it('una descarga en segundo plano que falla no lanza el error ni queda activa', async () => {
  const load = inBackground(() => Promise.reject(new Error('sin conexión')));
  expect(loadingInBackground()).toBe(true);
  await expect(load).resolves.toBe(false);
  expect(loadingInBackground()).toBe(false);
  await expect(inBackground(() => Promise.resolve())).resolves.toBe(true);
});
