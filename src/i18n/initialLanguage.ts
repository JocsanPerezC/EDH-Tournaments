const CRAWLER = /bot|crawl|spider|slurp|google-inspectiontool/i;

/**
 * Idioma al abrir la app: el que la persona ya usó, el de la dirección (`/en` es la portada en
 * inglés) o el del navegador. Los buscadores llegan con el navegador en inglés, así que para ellos
 * manda la dirección: si no, verían en inglés las páginas en español.
 */
export function initialLanguage({
  stored,
  pathname,
  browser,
  userAgent,
}: {
  stored: string | null;
  pathname: string;
  browser: string;
  userAgent: string;
}): string {
  if (stored) return stored;
  if (/^\/en\/?$/.test(pathname)) return 'en';
  if (CRAWLER.test(userAgent)) return 'es';
  return browser.startsWith('en') ? 'en' : 'es';
}
