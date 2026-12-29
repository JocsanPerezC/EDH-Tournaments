# 0023. Páginas compartidas sin cuenta

Fecha: 2026-12-29

## Contexto

Un torneo, un evento, una sede o un perfil se comparten con un enlace que cualquiera abre. Esas páginas se enlazan entre sí, así que un visitante podía recorrer la app sin entrar. Estuvo entre los pendientes abrir también Explorar al público.

## Decisión

- **Explorar sigue siendo para quien tiene cuenta.**
- **Un enlace compartido abre su página, completa y sin cuenta.** Eso incluye sus rondas y su pantalla grande, que son la misma página.
- **Ir a otra pide iniciar sesión**, y después de entrar la app lleva a donde se iba.
- La regla vive en un solo lugar, `SharedPage` en `src/app/AppRouter.tsx`, que compara la página con la que se abrió la app en esa pestaña. Los enlaces no cambian según quién mira.

## Consecuencias

- Es una regla de navegación, no de permisos: abrir la dirección de otra página pública en una pestaña nueva también la muestra. Lo que no debe verse lo protege la base.
- Los buscadores y las vistas previas funcionan igual, porque abren cada dirección directamente ([decisión 0018](0018-paginas-para-buscadores.md)).
- Una página pública nueva que se pueda compartir va dentro de `SharedPage` y en `isSharedPath` (`src/lib/account/returnPath.ts`).
