/**
 * Abre una página de la app en otra pestaña. Conserva quién la abrió: con eso la pestaña nueva sabe
 * que puede cerrarse sola. Solo para páginas propias; los enlaces externos llevan `noreferrer`.
 */
export function openAppTab(path: string) {
  window.open(path, '_blank');
}

/** Esta pestaña la abrió otra de la app: ofrece cerrarla en vez de volver. */
export const canCloseTab = () => Boolean(window.opener);
