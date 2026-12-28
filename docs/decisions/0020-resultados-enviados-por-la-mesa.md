# 0020. Resultados enviados por la mesa

Fecha: 2026-12-28

## Contexto

Life Counter EDH Tournaments, la app del contador de vidas (repositorio aparte), usa las mismas cuentas. Quien juega un torneo ya anota ahí la vida, el tiempo y quién gana; faltaba que ese resultado le llegara a quien organiza sin dictarlo mesa por mesa, y sin que un celular pueda cambiar la clasificación.

## Decisión

- **Lo que envía la mesa es un aviso, no un resultado.** Se guarda en `pod_reports`, aparte de `pod_results`. Cuenta solo cuando quien organiza lo confirma en Rondas, y confirmar es guardar la mesa como siempre, con sus mismas validaciones.
- **Un envío por mesa.** Otro envío reemplaza al anterior y queda marcado como corregido. Si la mesa ya estaba guardada, Rondas avisa «La mesa envió otro resultado» y no cambia nada sola.
- **Solo envía quien está sentado en esa mesa, con su cuenta, y con la ronda en juego.** La base comprueba los jugadores, el número de ganadores posibles y las reglas del torneo.
- **Nadie lee la tabla.** Como en Amigos, no tiene políticas ni permisos: todo pasa por funciones `SECURITY DEFINER`.
- **Con el resultado va un resumen de la partida** (turnos, mulligans, tiempos, vida final y cómo quedó fuera cada quien). Cada jugador ve lo suyo en «En la mesa», dentro de sus estadísticas, y solo cuenta si la mesa se guardó y el envío no se descartó.
- **Rondas pregunta cada 20 segundos** mientras está a la vista y hay una ronda en juego. No se usa Realtime: sería la única pantalla que lo necesita.

## Consecuencias

- `20270116120000_resultados_de_mesa.sql` puede aplicarse antes o después de publicar la web. Sin ella, Rondas y las estadísticas funcionan igual, sin el aviso. La app móvil sí la necesita para enviar.
- `reported_at` identifica cada envío: si la mesa manda otro mientras se revisa, `review_table_report` no lo marca.
- `tests/db/resultados-de-mesa.test.ts` comprueba quién puede enviar, leer y revisar.
- El envío se borra con su mesa. Los participantes sin cuenta aparecen en la mesa, pero alguien con cuenta tiene que enviarlo.
