import { act, fireEvent, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import i18n from '@/i18n';

/** Lo que comparten las pruebas que recorren la app completa (`src/app/App.*.test.tsx`). */

/** Las pantallas se descargan al abrirlas: la primera vez pueden tardar. */
export const wait = { timeout: 10_000 };
export const t = (key: string, options: Record<string, unknown> = {}) => i18n.t(key, options);

/** Navegador limpio y lo que jsdom no trae. */
export function resetBrowser() {
  localStorage.clear();
  sessionStorage.clear();
  window.scrollTo = vi.fn();
  // Lo pide GSAP, que se carga aparte.
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })) as never;
  Element.prototype.scrollIntoView = vi.fn();
}

/** Pulsa y deja que termine lo que el botón pone en marcha. */
export const press = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element);
  });
export const click = async (key: string, options?: Record<string, unknown>) =>
  press(await screen.findByRole('button', { name: t(key, options) }, wait));
export const inDialog = async () => within(await screen.findByRole('dialog'));
/** Confirma en el diálogo abierto. */
export const confirm = async (key: string) =>
  press((await inDialog()).getByRole('button', { name: t(key) }));

/** Abre una ruta dentro de la app ya cargada. */
export const visit = (path: string) =>
  act(() => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
