# 0012. Eventos recurrentes y torneos por fecha

Fecha: 2026-12-24

## Contexto

Una tienda puede repetir un torneo en varios días de la semana o llevar una liga. Cada jornada necesita su propia invitación, asistencia y resultados. La programación debe continuar aunque nadie tenga la aplicación abierta.

## Decisión

La migración `20261223120000_eventos.sql` guarda la plantilla en `events`. El calendario proyecta fechas, y solo la base genera un torneo real el día de juego en la zona horaria de la sede. La clave única por evento y fecha local evita duplicados. Una jornada ya generada mantiene su configuración y hora. La visibilidad depende de la serie completa para poder retirar una publicación.

Cada jugador se inscribe por jornada con su cuenta. La clasificación se calcula a partir de los resultados finalizados, sin copiar los totales a otra tabla. La identidad que recibe el cliente para agrupar inscripciones solo sirve dentro de la serie. Una cuenta desvinculada se identifica por inscripción para evitar unir personas por apodo.

## Consecuencias

- Los torneos independientes mantienen sus inscripciones manuales y su propio límite de diez. Las jornadas históricas no consumen ese cupo. El límite de diez eventos activos por organizador acota el trabajo automático.
- Una fecha cancelada o sin juego se conserva en `event_exceptions` con su número de inscripciones. Se retiran el torneo sin partidas y sus inscripciones para que las consultas de estadísticas existentes no lo contabilicen.
- Un evento finalizado se puede eliminar (`delete_event`, migración `20261227120000_eliminar_evento.sql`). Borra también sus torneos y resultados, que dejan de contar en las estadísticas. La sede se conserva.
- La imagen de un evento es opcional (migración `20261228120000_imagen_de_evento.sql`). `events.image_path` guarda la ruta en el bucket público `event-images`, dentro de una carpeta por evento y con un nombre aleatorio. El navegador la reduce antes de subirla. Quien tenga su dirección puede verla aunque el evento sea privado. Se guarda después del evento con `set_event_image`, así que un fallo de la imagen no impide guardar los cambios.
- Las jornadas activas reservan un lugar en el objetivo. Si se cancelan o caducan se libera y se programa la siguiente fecha disponible.
- Los cambios de recurrencia deben mantenerse alineados entre `src/domain/events.ts` y `event_internal.scheduled`. Las semanas empiezan el lunes. Los meses que no contienen el día elegido se omiten.
