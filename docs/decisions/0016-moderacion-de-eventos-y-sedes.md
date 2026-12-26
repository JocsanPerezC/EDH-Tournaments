# 0016. Moderación de eventos y sedes

Fecha: 2026-12-25

## Contexto

Los eventos y las sedes públicas aparecen en Explorar, pero la consola de la [decisión 0006](0006-consola-de-administracion.md) no podía verlos ni retirarlos. Además, los torneos que genera un evento aparecían en Actividad como creados por el organizador.

## Decisión

- `admin` y `super_admin` leen `events` y `venues` por RLS. Solo un `super_admin` modera, con `admin_set_event_hidden`, `admin_set_venue_hidden` y `admin_remove_event_image`.
- Ocultar un evento lo vuelve privado, junto con sus torneos, y guarda en `events.hidden_visibility` la visibilidad que tenía. Ocultar una sede le quita `is_public` y marca `venues.hidden`. Volver a mostrar restaura la visibilidad anterior.
- Dos restricciones (`events_hidden_check` y `venues_hidden_check`) impiden que el organizador publique lo que está oculto. Así no hubo que cambiar las funciones que guardan o leen eventos y sedes.
- La actividad registra creación, cierre manual y eliminación de eventos, creación y eliminación de sedes, y cada acción de moderación. Un torneo generado por un evento queda sin responsable, con `details.automatic` y el nombre del evento.
- Un superadministrador puede corregir los datos de una sede, pero no publicarla desde la consola ni cambiar su dueño. Queda en Actividad como `venue.updated`; los cambios del propio dueño no se registran.
- También puede corregir el nombre, la descripción y el precio de un evento (`event.updated`). Fechas, sede, reglas y cupos quedan solo en manos del organizador, porque cambiarlos puede crear o mover jornadas con gente inscrita.

## Consecuencias

- El organizador y los participantes conservan el acceso a un evento oculto, y las inscripciones con código siguen abiertas. Para detener a una cuenta se usa la suspensión.
- Ocultar no avisa al organizador. Se entera al intentar publicar, con un mensaje junto al formulario.
- Un evento que termina por fecha o por cantidad de torneos no genera una entrada en Actividad, porque no cambia ninguna fila.
- Quitar una imagen borra su archivo del bucket público. El organizador puede subir otra.
- Al eliminar un evento solo se registra el evento, no cada uno de sus torneos.
- Los torneos de eventos creados antes de esta migración siguen a nombre del organizador en Actividad.
