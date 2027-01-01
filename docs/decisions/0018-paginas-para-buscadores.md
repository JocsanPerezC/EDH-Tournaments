# 0018. Páginas para los buscadores

Fecha: 2026-12-26

## Contexto

La app es una SPA con un solo `index.html`: todas las rutas compartían título, descripción y la dirección canónica del inicio, así que Google podía tomar las demás páginas por copias. El inicio llegaba sin texto y la versión en inglés no tenía dirección propia.

## Decisión

- `scripts/paginas-publicas.ts` (plugin de Vite) escribe al compilar un HTML por página pública (`/`, `/en`, `/about`, `/contact`, `/trial`, `/privacy`, `/terms`) con su título, descripción y canónica. Las dos portadas llevan además su texto, tomado de `src/i18n/`; React lo reemplaza cuando el landing está descargado.
- `/en` es la portada en inglés y se enlaza con `/` mediante `hreflang`. El idioma guardado de cada persona manda sobre la dirección; a los buscadores, que llegan con el navegador en inglés, se les muestra el de la dirección (`src/i18n/initialLanguage.ts`).
- Las demás rutas usan `app.html`, con `noindex`. También es el HTML del service worker y el que toma `api/share.ts`.
- `api/share.ts` responde además `/e/:id` y `/s/:id`. Los torneos, las sedes y los eventos públicos pueden salir en buscadores; los perfiles, las invitaciones y los eventos no listados, no.

## Consecuencias

- Una página pública nueva se agrega a `PAGES`, `vercel.json` y `public/sitemap.xml`; `tests/paginas-publicas.test.ts` avisa si falta alguna.
- El mapa del sitio no incluye eventos ni sedes: el directorio solo lo ven jugadores con sesión (decisión 0014) y listarlo ahí lo haría público.
- `index.html` sigue siendo la única plantilla: si cambia su cabecera de forma que el plugin no encuentre lo que reemplaza, la compilación falla.
- Al agregar un idioma o cambiar el dominio, hay que actualizar `ORIGIN`, el mapa del sitio y `robots.txt`.
