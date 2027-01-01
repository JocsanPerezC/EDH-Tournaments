/**
 * Páginas públicas para los buscadores.
 *
 * La app es una SPA con un solo HTML. Al compilar, este plugin parte de él y escribe:
 * - un HTML por página pública, con su título, descripción, dirección canónica e idiomas; las dos
 *   portadas (`/` en español y `/en` en inglés) llevan además su texto, sacado de `src/i18n/`;
 * - `app.html`, sin nada de eso y con `noindex`, para las demás rutas (vercel.json) y para el
 *   service worker.
 *
 * Al agregar una página aquí, súmala también a vercel.json, public/sitemap.xml y `globIgnores`.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { landing as en } from '../src/i18n/en/landing.ts';
import { landing as es } from '../src/i18n/es/landing.ts';

const ORIGIN = 'https://edh-tournaments.vercel.app';
const PREVIEW_BLOCK = /<!-- vista-previa -->[\s\S]*?<!-- \/vista-previa -->/;
const ROBOTS = /<meta name="robots" content="[^"]*" \/>/;

type Landing = typeof es;
type Page = {
  path: string;
  lang: 'es' | 'en';
  title: string;
  description: string;
  /** Texto de la portada, con los enlaces a las demás páginas. */
  landing?: Landing;
};

export const PAGES: Page[] = [
  {
    path: '/',
    lang: 'es',
    title: 'Organizador de torneos de Commander (EDH) gratis | EDH Tournaments',
    description:
      'Organizador de torneos de Commander (EDH) gratis: agrega jugadores, arma mesas de 3 a 5, genera rondas y comparte la clasificación con un enlace.',
    landing: es,
  },
  {
    path: '/en',
    lang: 'en',
    title: 'Commander tournament organizer (EDH), free | EDH Tournaments',
    description:
      'Free Commander (EDH) tournament organizer: add players, build pods of 3 to 5, generate rounds and share live standings with a link.',
    landing: en as unknown as Landing,
  },
  {
    path: '/about',
    lang: 'es',
    title: 'Acerca de EDH Tournaments: app para torneos de Commander',
    description: es.about.lead,
  },
  {
    path: '/contact',
    lang: 'es',
    title: 'Contacto | EDH Tournaments',
    description:
      'Escribe para dudas, ideas, errores o ayuda para usar EDH Tournaments en tu tienda.',
  },
  {
    path: '/trial',
    lang: 'es',
    title: 'Prueba sin cuenta: arma un torneo de Commander | EDH Tournaments',
    description: es.trial.createDescription,
  },
  {
    path: '/privacy',
    lang: 'es',
    title: 'Política de privacidad | EDH Tournaments',
    description: 'Qué datos guarda EDH Tournaments, para qué los usa y cómo pedir que se borren.',
  },
  {
    path: '/terms',
    lang: 'es',
    title: 'Términos y condiciones | EDH Tournaments',
    description: 'Las condiciones para usar EDH Tournaments, la app de torneos de Commander.',
  },
];

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!,
  );

const pageUrl = (path: string) => `${ORIGIN}${path}`;

function head({ path, lang, title, description, landing }: Page) {
  const meta = (name: string, content: string) =>
    `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escapeHtml(content)}" />`;
  return [
    '<!-- vista-previa -->',
    meta('description', description),
    `<link rel="canonical" href="${pageUrl(path)}" />`,
    ...(landing
      ? [
          `<link rel="alternate" hreflang="es" href="${pageUrl('/')}" />`,
          `<link rel="alternate" hreflang="en" href="${pageUrl('/en')}" />`,
          `<link rel="alternate" hreflang="x-default" href="${pageUrl('/')}" />`,
        ]
      : []),
    meta('og:type', 'website'),
    meta('og:site_name', 'EDH Tournaments'),
    meta('og:locale', lang === 'en' ? 'en_US' : 'es_ES'),
    meta('og:title', title),
    meta('og:description', description),
    meta('og:url', pageUrl(path)),
    meta('og:image', pageUrl('/og-image.png')),
    meta('og:image:width', '1200'),
    meta('og:image:height', '630'),
    meta('og:image:alt', 'EDH Tournaments'),
    meta('twitter:card', 'summary_large_image'),
    meta('twitter:title', title),
    meta('twitter:description', description),
    meta('twitter:image', pageUrl('/og-image.png')),
    ...(landing ? [siteData()] : []),
    '<!-- /vista-previa -->',
  ].join('\n    ');
}

/** Con esto Google muestra «EDH Tournaments» como nombre del sitio, en vez del dominio de Vercel. */
function siteData() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'EDH Tournaments',
    url: `${ORIGIN}/`,
  };
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

/** El mismo texto que dibuja LandingPage, para quien no ejecuta JavaScript. React lo reemplaza. */
function landingBody(text: Landing, lang: Page['lang']) {
  const { intro, concept, sides, faq, cta, navigation, trial, about, footer } = text;
  const p = (value: string) => `<p>${escapeHtml(value)}</p>`;
  const h = (level: 2 | 3, value: string) => `<h${level}>${escapeHtml(value)}</h${level}>`;
  const link = (href: string, value: string) => `<a href="${href}">${escapeHtml(value)}</a>`;
  const list = (items: string[]) =>
    `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
  return [
    '<div class="static-home">',
    '<header>',
    '<img src="/edh-tournaments-icon.svg" alt="EDH Tournaments" width="96" height="96" />',
    p(intro.kicker),
    `<h1>${escapeHtml(`${intro.titleBefore}${intro.titleAccent}${intro.titleAfter} ${intro.titleSecond}`)}</h1>`,
    p(intro.description),
    `<nav>${link('/trial', trial.action)} ${link('/register', navigation.createAccount)}</nav>`,
    '</header>',
    '<main>',
    h(2, concept.title),
    h(3, concept.step1Title),
    p(concept.step1Description),
    h(3, concept.step2Title),
    p(concept.step2Description),
    h(3, concept.step3Title),
    p(concept.step3Description),
    h(2, sides.title),
    p(sides.description),
    h(3, sides.organizerTitle),
    list([
      sides.organizer1,
      sides.organizer2,
      sides.organizer3,
      sides.organizer4,
      sides.organizer5,
    ]),
    h(3, sides.playerTitle),
    list([sides.player1, sides.player2, sides.player3, sides.player4]),
    h(2, navigation.faq),
    ...(
      [
        [faq.accountQuestion, faq.accountAnswer],
        [faq.costQuestion, faq.costAnswer],
        [faq.scoringQuestion, faq.scoringAnswer],
        [faq.gameQuestion, faq.gameAnswer],
        [faq.shareQuestion, faq.shareAnswer],
        [faq.screenQuestion, faq.screenAnswer],
      ] as const
    ).flatMap(([question, answer]) => [h(3, question), p(answer)]),
    h(2, cta.title),
    p(cta.description),
    '</main>',
    '<footer>',
    `<nav>${[
      link('/about', footer.about),
      link('/contact', about.contactTitle),
      link('/privacy', footer.privacy),
      link('/terms', footer.terms),
      lang === 'es' ? link('/en', 'English') : link('/', 'Español'),
    ].join(' ')}</nav>`,
    p(footer.fanContent),
    '</footer>',
    '</div>',
  ].join('\n');
}

/** Cambia algo del HTML y falla si ya no está: así un cambio en index.html no pasa inadvertido. */
function swap(html: string, find: string | RegExp, value: string) {
  const next = html.replace(find, () => value);
  if (next === html && !html.includes(value)) throw new Error(`index.html ya no tiene ${find}`);
  return next;
}

export function renderPage(html: string, page: Page) {
  let next = swap(html, PREVIEW_BLOCK, head(page));
  next = swap(next, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  next = swap(next, /<html lang="[^"]*"/, `<html lang="${page.lang}"`);
  if (!page.landing) return next;
  return swap(
    next,
    '<div id="root"></div>',
    `<div id="root">${landingBody(page.landing, page.lang)}</div>`,
  );
}

/** HTML de las rutas que no van a los buscadores. api/share.ts también parte de él. */
export const renderShell = (html: string) =>
  swap(
    swap(html, ROBOTS, '<meta name="robots" content="noindex" />'),
    /\s*<link rel="canonical"[^>]*>/,
    '',
  );

export function publicPages(): Plugin {
  let outDir = 'dist';
  return {
    name: 'paginas-publicas',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    // Antes de closeBundle, donde vite-plugin-pwa reúne los archivos del service worker.
    async writeBundle() {
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      await writeFile(join(outDir, 'app.html'), renderShell(html));
      for (const page of PAGES) {
        const file = join(outDir, page.path, 'index.html');
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, renderPage(html, page));
      }
    },
  };
}
