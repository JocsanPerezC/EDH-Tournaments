# 0025. Parejas en Dual Commander

Fecha: 2026-12-31

## Contexto

Dual Commander se juega dos contra dos. Hasta ahora las mesas se armaban por persona: en cada ronda cambiaba el compañero y los puntos eran de cada quien. Muchos torneos se inscriben por pareja y clasifican por pareja.

## Decisión

- Al crear un torneo de Dual Commander se elige si las parejas son **fijas** (`tournaments.fixed_pairs`) o **cambian**, que es lo de antes. No se cambia después, y con parejas fijas tampoco el formato. Los torneos que ya existían siguen igual.
- **Una pareja son dos `players` con el mismo `pair_id`.** No hay tabla de parejas: cada quien conserva su cuenta, su mazo y su historial, y las mesas y los resultados siguen siendo por persona.
- **Solo quien organiza arma las parejas** (`save_player_pairs`). Con alguien activo sin pareja no se genera la ronda. Una pareja que ya está en una ronda no se separa, porque comparten sus puntos: solo se retira junta.
- **Cada mesa es pareja contra pareja.** Se emparejan por puntos y sin repetir rivales, con la misma búsqueda que las mesas de siempre (`seatGroups`), donde cada pareja cuenta como una.
- **Si sobra una pareja, descansa y recibe una victoria**, con los puntos de quienes ganaron en esa ronda (o en la anterior, si nadie ganó). Por dentro es un pod de solo esas dos personas. Descansa quien menos lo ha hecho y, entre esas, la de menos puntos. La web anota esa victoria al terminar la ronda; `complete_expired_rounds`, si se cierra sola.
- **Si las parejas cambian, también se juega dos contra dos.** Solo se genera la ronda con un número par de personas activas (cuatro o más), todas las mesas son de cuatro y, si sobran dos, descansan igual que una pareja. En mesas libres, cada mesa es de cuatro. Quién juega con quién se decide en la mesa y los puntos son de cada persona. Lo jugado antes de esta regla no cambia.
- **Un pod de dos personas es siempre un descanso** (`isBye` y `event_internal.is_bye`), porque una mesa donde se juega es de tres o más.
- **La clasificación tiene un puesto por pareja** (`Standing.partner`). En el perfil, la victoria sigue contando como de cada quien.
- También sirven en **mesas libres** ([0024](0024-mesas-libres.md)): ahí cada mesa son dos parejas completas (`event_internal.guard_free_pairs`), nadie descansa y quien no tiene pareja espera sin detener a los demás. Se sientan por equipos (`freeTeams`).
- Quedan fuera los eventos.

## Consecuencias

- El descanso cuenta como partida ganada en la clasificación y en el historial, pero no es una mesa: lo que recorra pods para mostrar o medir partidas pasa antes por `playedPods`.
- Un descanso no tiene duración: con el desempate por tiempo de victoria, queda detrás de quien ganó jugando.
- La base no guarda el orden de los asientos. Al leer un torneo, `withPartnersTogether` deja a cada quien junto a su pareja, y `get_my_tournament_table` hace lo mismo para Life Counter.
- Un reporte de Life Counter que dé victoria a una persona y derrota a su pareja queda sin resultado para que lo decida quien organiza (`matchPartners`).
- Los puestos se siguen calculando en dos lados, `src/domain/scoring.ts` y la base, que ahora los reúne en `event_internal.tournament_totals`. Si cambia uno, cambia el otro.
- Mientras falte la migración, la web no ofrece las parejas fijas (`fixedPairsReady`).
