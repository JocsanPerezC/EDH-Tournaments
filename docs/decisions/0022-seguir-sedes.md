# 0022. Seguir sedes

Fecha: 2026-12-29

## Contexto

Un jugador suele jugar en una o dos tiendas, pero Explorar le mostraba lo de todas por igual y su Inicio solo repetía sus últimos torneos. Seguir a un organizador no resuelve lo mismo: una persona puede organizar en varios lugares, y lo que el jugador busca es qué hay en su tienda.

## Decisión

- **Se siguen sedes, no organizadores.** Solo cuentas de jugador y solo sedes públicas (`event_internal.published_venues`).
- **Si una sede deja de ser pública, no sale en ningún lado mientras tanto.** La fila se conserva: si vuelve a ser pública, el jugador la sigue como antes.
- **Quien administra la sede sabe cuántos la siguen, nunca quiénes.** Lo ve en «Mis sedes», desde el primero.
- **Seguir ordena, no oculta.** En Eventos y Torneos, lo de sus sedes sale primero en su propio grupo. En Sedes no se agrupa, porque la tarjeta se movería al tocar el botón; hay un filtro «Solo las que sigo».
- **El Inicio del jugador muestra lo que está jugando y «Lo último»**: la última sede que siguió, el último evento en que se inscribió y el último torneo que jugó.

## Consecuencias

- `venue_follows` no tiene permisos directos: se usa por `set_venue_follow`, `get_followed_venues` y `get_venue_followers`. Se borra con la cuenta o con la sede, y sale en «Mis datos».
- La app funciona con o sin `20270119120000_seguir_sedes.sql`; sin ella no ofrece seguir.
- No hay avisos cuando una sede publica algo.
- Compartir una misma sede entre varios organizadores llegó después ([decisión 0026](0026-compartir-sedes.md)).
