const storageKey = 'torneos-tcg.invitation-return-path';

/** Páginas compartidas: se ven sin cuenta, pero para pasar de una a otra hay que entrar. */
const shared = /^\/[tesu]\/[^/\\]/;
export const isSharedPath = (path: string) => shared.test(path);

/** A dónde se puede volver después de entrar: una invitación o una página compartida. */
export function safeReturnPath(value: string | null | undefined) {
  return value && (/^\/unirse\/[^/\\]/.test(value) || isSharedPath(value)) ? value : undefined;
}

export function savedReturnPath() {
  try {
    return safeReturnPath(sessionStorage.getItem(storageKey));
  } catch {
    return undefined;
  }
}

export function saveReturnPath(path: string) {
  const validPath = safeReturnPath(path);
  if (!validPath) return;
  try {
    sessionStorage.setItem(storageKey, validPath);
  } catch {
    // The redirect query remains available when session storage is unavailable.
  }
}

export function clearReturnPath() {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // Nothing to clear when session storage is unavailable.
  }
}
