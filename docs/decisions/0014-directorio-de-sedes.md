# 0014. Directorio público de sedes y nombres por jornada

Fecha: 2026-12-24

## Contexto

Las sedes de la [decisión 0013](0013-sedes.md) solo servían para rellenar eventos. Un jugador no podía descubrir una tienda sin eventos programados, y todas las jornadas de una serie tenían el mismo nombre. Una sede también puede ser una casa particular, así que publicarla debe ser una elección.

## Decisión

- `venues.is_public` nace en `false`, también para las sedes existentes. Solo el dueño la publica. Una sede pública aparece en Explorar y tiene un enlace estable en `/s/:id`, aunque no tenga eventos.
- De una sede privada, los eventos públicos solo muestran nombre, ciudad, región y país ([decisión 0015](0015-sedes-de-cualquier-pais.md)). La dirección, el punto y el contacto llegan al dueño y a los inscritos.
- `event_internal.published_venues` define qué sedes son públicas. Excluye a las cuentas suspendidas o que ya no son organizadoras.
- Un torneo independiente puede guardar `tournaments.venue_id`. Una jornada usa siempre la sede de su evento.
- `events.naming` elige el nombre de las jornadas nuevas: con fecha (por defecto), con número («Fecha 6 de 8», o «Fecha 6» si el evento no tiene un total de torneos) o solo el del evento. El nombre se guarda en `events.language`, el idioma en que se guardó el formulario («Matchday 6 of 8» en inglés, migración `20261229120000_idioma_del_evento.sql`), y no cambia si después se modifica el total. Cada torneo se puede renombrar sin afectar a los demás. `tournaments.event_number` guarda su posición en el evento, es fijo y se muestra aparte del nombre (`EditionNumber`).

## Consecuencias

- Este directorio reemplaza la privacidad descrita en la decisión 0013.
- La lectura directa de `tournaments` oculta a terceros los torneos vinculados a una sede privada, para no revelar su identificador. La página pública `/t/:slug` sigue disponible mediante su RPC. Por eso, al crear un torneo no se debe pedir la fila insertada.
- Los números no se reasignan al cancelar fechas. Una jornada retirada sin jugar no ocupa número.
- Favoritos, seguidores y notificaciones quedan fuera de esta etapa.
