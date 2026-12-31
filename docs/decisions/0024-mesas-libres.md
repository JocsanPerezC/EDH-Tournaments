# 0024. Mesas libres: torneos sin rondas

Fecha: 2026-12-30

## Contexto

En los torneos casuales las mesas no van parejas: unas terminan antes, la gente llega tarde y nadie quiere esperar a que acabe una ronda. Lo único que importa son los puntos. El modelo solo conocía torneos por rondas.

## Decisión

- Un torneo se crea **por rondas** (lo de siempre) o de **mesas libres** (`tournaments.free_tables`). No se cambia después.
- **Cada mesa libre es una ronda propia con un solo pod.** `rounds.number` solo es consecutivo; `pods.number` es la mesa donde se sientan y se reutiliza al desocuparse. Así resultados, tiempos, envíos de Life Counter y estadísticas no necesitan otro modelo.
- `planned_rounds` no se usa y vale 1000 (`FREE_TABLES_ROUNDS`), exigido por un `CHECK`: ninguna regla de «ya jugó todas sus rondas» da el torneo por terminado. **Lo cierra quien organiza.**
- **Solo quien organiza arma mesas**, de 3 a 5 personas (con parejas fijas, de dos parejas). La app sugiere a quien más espera con quienes menos se ha cruzado; se puede cambiar a cualquiera.
- **La clasificación es solo por puntos.** Con los mismos, comparten el puesto. No hay máximo de partidas: se muestra cuántas lleva cada quien.
- Nadie está en dos mesas a la vez: lo cuida la base al sentar a alguien y al reabrir una mesa (`event_internal.guard_free_table` y `guard_free_table_reopened`), aunque dos pantallas armen al mismo tiempo. Tampoco se arman mesas en un torneo finalizado.
- Los eventos quedan fuera: sus jornadas siguen por rondas.

## Consecuencias

- Quien junta más mesas tiene más oportunidades de sumar. Es a propósito: es un formato casual.
- El criterio de clasificación vive en dos lados, como el de siempre: `src/domain/scoring.ts` y las RPC de estadísticas y perfil. Si cambia uno, cambia el otro.
- Una pantalla nueva que muestre «Ronda N» tiene que mirar antes `freeTables`.
- Guardar termina la mesa. Si quien organiza anota el resultado antes de que lo mande Life Counter, ese envío llega tarde: los puntos ya cuentan, pero se pierde su resumen (mulligans, tiempo por jugador, quién empezó).
- Una mesa olvidada se cierra a las 48 horas y un torneo sin actividad a los 30 días, con las mismas tareas de siempre.
