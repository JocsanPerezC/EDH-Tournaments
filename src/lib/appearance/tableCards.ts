import { useSyncExternalStore } from 'react';

/**
 * Las mesas de una ronda se ven con sus cartas o como lista: "Mesas con cartas" en Configuración o
 * el menú de la ronda. Se guarda en este navegador, como el modo oscuro.
 */
const STORAGE_KEY = 'torneos-tcg.table-cards';
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
};
let current: boolean | undefined;

export function tableCardsSetting(): boolean {
  return (current ??= read());
}

export function setTableCardsSetting(on: boolean) {
  current = on;
  try {
    if (on) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, '0');
  } catch {
    // Sin almacenamiento, la opción dura hasta recargar.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  // Otra pestaña abierta de la app también se entera.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    current = undefined;
    listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export const useTableCards = () => useSyncExternalStore(subscribe, tableCardsSetting, () => true);
