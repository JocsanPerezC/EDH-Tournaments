# 0019. Amigos y quién ve un perfil

Fecha: 2026-12-27

## Contexto

El perfil de un jugador era privado o público ([decisión 0007](0007-perfil-publico.md)). Faltaba algo intermedio: que lo vea la gente con la que se juega. Seguir a organizadores es otra necesidad y queda para después, aparte.

## Decisión

- **La amistad es mutua y se pide.** `friendships` guarda una fila por pareja, sin importar quién la envió. Solo la tienen cuentas `player`.
- **Nadie lee la tabla.** No tiene políticas ni permisos: todo pasa por funciones `SECURITY DEFINER` que trabajan por apodo y nunca devuelven identificadores de cuenta.
- **Un rechazo no se cuenta.** Quien envió la solicitud la sigue viendo como enviada. Quitar a un amigo tampoco se avisa.
- **`profile_visibility` admite `friends`, que es el valor de una cuenta nueva.** La migración pasa los perfiles privados a esa opción: como nadie tiene amigos al aplicarla, nadie los ve hasta que su dueño acepte a alguien. Con `private` no los ve ni un amigo.
- **Un perfil que no se puede ver dice solo «Perfil privado»,** sin explicar si es de amigos o de nadie. El apodo, la foto y la fecha de alta los ve cualquier jugador u organizador con sesión.
- **Quién puede ver un perfil se decide en la base** (`get_public_profile` y `get_player_card`), no en la interfaz.
- **`hasAccount`** en el torneo dice qué participantes tienen cuenta, solo a quien inició sesión, para abrir su ficha en un diálogo desde las mesas y la clasificación.

## Consecuencias

- `/perfil` es la página propia: estadísticas, historial y mazos, con todos los torneos. Los demás ven lo mismo solo con torneos públicos. Los datos de la cuenta pasaron a Configuración, que es un índice de tarjetas con una página por tema.
- Un organizador no tiene amigos ni página propia; ve las fichas de los jugadores sin poder agregarlos.
- `20270115120000_amigos.sql` se aplica **antes** de publicar la app: sin ella, Amigos muestra un error.
- `tests/db/amigos.test.ts` comprueba que un perfil privado no se filtra. Una función nueva que devuelva datos de otro jugador debe respetar la misma regla y sumar su caso ahí.
- No hay bloqueo ni reporte todavía. Una solicitud rechazada no se puede volver a enviar, y cada cuenta puede tener 50 sin responder.
