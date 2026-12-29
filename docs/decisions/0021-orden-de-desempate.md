# 0021. Orden de desempate por torneo y por evento

Fecha: 2026-12-29

## Contexto

La clasificación desempataba siempre igual: kills y luego fuerza de oponentes. Hay grupos que prefieren premiar a quien gana más rápido, a quien hace la primera sangre o no contar las kills. El puesto se calcula en dos lados: la app (clasificación, vista pública, tabla del evento) y la base (historial y perfiles).

## Decisión

- **Puntos, récord y win rate van siempre primero.** Solo se elige lo que decide después: kills, fuerza de oponentes, tiempo de victoria y primera sangre, en el orden que quiera quien organiza. Lo que no está en la lista no desempata; si la lista queda vacía, quienes empatan comparten el puesto.
- **Kills y primera sangre solo cuentan si el torneo las anota.** Se guardan en la lista aunque no se anoten, y la app las deja fuera (`activeTieBreakers`). En el formulario no se eligen dos veces: agregarlas al desempate es empezar a anotarlas, y quitarlas, dejar de hacerlo. La forma de victoria va aparte, con su propio selector, porque solo se anota.
- **El tiempo es el promedio de las victorias, en segundos enteros.** Quien no tiene victorias con tiempo va detrás de quien sí.
- **El orden se cambia hasta que empieza la primera ronda.** Después queda fijo en la pantalla, para que nadie cambie de puesto por una regla nueva.
- **El evento tiene su propio orden**, que usa su clasificación general y heredan los torneos que se creen después. Los que ya existen conservan el suyo.
- **Lo nuevo arranca con el tiempo de victoria** y, si se anotan, las kills (`NEW_TIE_BREAKERS`); la fuerza de oponentes se agrega si se quiere. Los torneos y eventos anteriores siguen con kills y fuerza de oponentes (`DEFAULT_TIE_BREAKERS`).

## Consecuencias

- `tie_breakers` en `tournaments` y `events` guarda la lista. Sus valores son los de `TIE_BREAKERS` en `src/domain/tieBreakers.ts`.
- `compareStandings` (`src/domain/scoring.ts`) y `event_internal.tie_key` hacen el mismo cálculo: si cambia uno, cambia el otro. `tests/db/torneos.test.ts` compara los puestos de ambos con torneos al azar.
- La clasificación se calcula al leerla: el tiempo corregido de una mesa puede mover puestos si ese torneo desempata por tiempo.
- `20270118120000_orden_de_desempate.sql` se aplica antes de publicar la web. Sin ella no se pueden crear torneos, porque los nuevos ya envían su desempate; los que existen funcionan con el orden de siempre.
