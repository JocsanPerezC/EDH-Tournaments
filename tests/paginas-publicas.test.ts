import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGES, renderPage, renderShell } from '../scripts/paginas-publicas.ts';

const html = readFileSync('index.html', 'utf8');
const page = (path: string) =>
  renderPage(
    html,
    PAGES.find((item) => item.path === path)!,
  );

describe('páginas públicas', () => {
  it('cada una tiene su título, su descripción y su propia dirección canónica', () => {
    for (const { path, title } of PAGES) {
      const result = page(path);
      expect(result).toContain(`<title>${title.replace('&', '&amp;')}</title>`);
      expect(result.match(/rel="canonical"/g)).toHaveLength(1);
      expect(result).toContain(
        `<link rel="canonical" href="https://edh-tournaments.vercel.app${path}" />`,
      );
      expect(result).toContain('content="index, follow"');
    }
    expect(new Set(PAGES.map((item) => item.description)).size).toBe(PAGES.length);
  });

  it('las portadas llevan su texto en su idioma y se enlazan entre sí', () => {
    const spanish = page('/');
    const english = page('/en');
    expect(spanish).toContain('<html lang="es"');
    expect(spanish).toContain('¿Cuesta algo?');
    expect(english).toContain('<html lang="en"');
    expect(english).toContain('Does it cost anything?');
    for (const result of [spanish, english])
      expect(result.match(/hreflang="(es|en|x-default)"/g)).toHaveLength(3);
    expect(page('/about')).toContain('<div id="root"></div>');
  });

  it('el HTML de las demás rutas no se ofrece a los buscadores', () => {
    const shell = renderShell(html);
    expect(shell).toContain('content="noindex"');
    expect(shell).not.toContain('rel="canonical"');
    expect(shell).toContain('<div id="root"></div>');
  });

  it('vercel.json y el mapa del sitio conocen todas las páginas', () => {
    const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
      rewrites: { source: string; destination: string }[];
    };
    const sitemap = readFileSync('public/sitemap.xml', 'utf8');
    for (const { path } of PAGES) {
      expect(sitemap).toContain(`<loc>https://edh-tournaments.vercel.app${path}</loc>`);
      if (path !== '/')
        expect(rewrites).toContainEqual({ source: path, destination: `${path}/index.html` });
    }
    expect(rewrites.at(-1)).toEqual({ source: '/(.*)', destination: '/app.html' });
  });
});
