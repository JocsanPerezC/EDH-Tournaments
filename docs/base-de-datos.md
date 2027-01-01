# Base de datos

Cómo queda la base de Supabase con las 53 migraciones de `supabase/migrations/` aplicadas. El SQL es la fuente de verdad: este documento es el mapa. Para aplicar migraciones, ver [operacion.md](operacion.md).

Revisado el 2026-12-29 aplicando las migraciones en un Postgres en memoria; tablas, columnas y funciones coinciden con `src/lib/supabase/database.types.ts`.

## Mapa

```text
auth.users ─ profiles ─┬─ tournaments ─┬─ players ──────── decks (copia del mazo elegido)
                       │               ├─ rounds ─ pods ─┬─ pod_players
                       │               │                 ├─ pod_results
                       │               │                 └─ pod_reports (lo que envió la mesa)
                       │               └─ tournament_join_links
                       ├─ venues ─ events ─┬─ tournaments (una por jornada)
                       │                   └─ event_exceptions
                       ├─ venue_follows (jugador y sede)
                       ├─ venue_permissions (organizador y sede ajena)
                       ├─ decks
                       ├─ friendships (dos cuentas)
                       ├─ login_accesses · failed_login_attempts
                       └─ admin_audit_log · app_errors (última cuenta afectada) · feedback (quien escribió)
```

## Tablas

Todas tienen RLS activada.

### Cuentas

| Tabla                   | Qué guarda                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`              | Nombre privado, apodo público, foto, rol (`role`, `role_locked`), aceptación legal, suspensión y quién ve su perfil (`private`, `friends` o `public`).                |
| `decks`                 | Mazos: enlace, nombre, comandante y colores.                                                                                                                          |
| `friendships`           | Una fila por pareja de jugadores: quién pidió, quién recibió, estado (`pending`, `accepted`, `rejected`) y fechas. Se borra con cualquiera de las dos cuentas.        |
| `login_accesses`        | Un registro por inicio de sesión: fecha, IP, lugar aproximado y dispositivo. `purge_login_records` (pg_cron, diaria) borra la IP a los 90 días; lo demás se conserva. |
| `failed_login_attempts` | Intentos fallidos con el correo enmascarado y su hash; se borran a los 90 días.                                                                                       |

### Torneos

| Tabla                   | Qué guarda                                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tournaments`           | Datos, límites, reglas de la casa y `public_slug`. Si es la jornada de un evento: `event_id`, `event_date`, `event_starts_at` y `event_number`. `image_path` es su foto, si tiene, y `winners_image_path` la de los ganadores. |
| `players`               | Inscripciones: manuales (`profile_id` vacío) o vinculadas a una cuenta, con la copia del mazo elegido (`deck_*`).                                                                                                              |
| `rounds`                | Rondas: número, estado, semilla del emparejamiento, inicio y fin.                                                                                                                                                              |
| `pods`                  | Mesas y la hora en que terminaron (`finished_at`).                                                                                                                                                                             |
| `pod_players`           | Quién se sienta en cada mesa.                                                                                                                                                                                                  |
| `pod_results`           | Resultado por jugador: puntos, kills, primera sangre y forma de victoria.                                                                                                                                                      |
| `pod_reports`           | Lo que envió la mesa desde Life Counter: resultado, resumen de la partida, quién lo envió y si ya se usó (`pending`, `used`, `discarded`). No cuenta hasta guardar la mesa.                                                    |
| `tournament_join_links` | Invitación del torneo: token del enlace y código corto; `revoked_at` si se anuló.                                                                                                                                              |

### Eventos y sedes

| Tabla               | Qué guarda                                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `events`            | Serie de torneos: calendario (`starts_on`, `frequency`, `weekdays`, `ends_on` o `target`), reglas que heredan sus jornadas, sede, imagen, idioma y visibilidad. |
| `event_exceptions`  | Fechas del calendario que no se jugaron o se cancelaron, con el motivo.                                                                                         |
| `venues`            | Sedes de cada organizador: país, región, ciudad, dirección, contacto y coordenadas; `is_public` la muestra en el directorio.                                    |
| `venue_follows`     | Sedes que sigue cada jugador y desde cuándo. Solo se siguen las públicas ([decisión 0022](decisions/0022-seguir-sedes.md)).                                     |
| `venue_permissions` | Quién pidió usar la sede de otra cuenta, con su mensaje, y si se aceptó o rechazó ([decisión 0026](decisions/0026-compartir-sedes.md)).                         |

La sede de un evento o de un torneo puede ser de otra cuenta con permiso: lo exige el disparador `guard_venue_use`. Al quitar el permiso o borrar la sede, `detach_venue` separa lo que la usaba sin borrarlo.

En `tournaments`, `is_public` deja abrir su página (`/t/:slug`) y `listed` la publica en Explorar y en la página de su sede; `listed` nace en `false` y las jornadas de un evento no la usan.

`tie_breakers`, en `tournaments` y en `events`, es el orden de los desempates después de puntos, récord y win rate (`kills`, `opponents`, `time`, `firstBlood`); una jornada nace con el de su evento ([decisión 0021](decisions/0021-orden-de-desempate.md)).

`free_tables`, en `tournaments`, es un torneo de mesas libres, sin rondas: cada mesa es una fila de `rounds` con un solo pod, `pods.number` es la mesa donde se sientan y `planned_rounds` vale 1000 porque no se usa. Un `CHECK` lo exige y no lo permite en jornadas de eventos ([decisión 0024](decisions/0024-mesas-libres.md)).

`fixed_pairs`, en `tournaments`, es un torneo de Dual Commander con parejas fijas, y `players.pair_id` lo comparten las dos personas de cada una. Un `CHECK` exige ese formato, sin evento. Se combina con `free_tables`. `save_player_pairs` arma o separa varias parejas en una sola orden, con los permisos de quien llama. Quienes descansan son un pod de solo dos personas (`event_internal.is_bye`), también cuando las parejas cambian. `event_internal.tournament_totals` reúne los puestos que usan las estadísticas, el historial y el perfil público. Ver `docs/decisions/0025-parejas-fijas.md`.

`companion_url`, en `tournaments` y en `events`, es el enlace de Magic Companion (solo de wizards.com); un torneo sin enlace propio muestra el de su evento.

`hidden_visibility` en `events` y `hidden` en `venues` son la moderación: las cambia un `super_admin`.

### Administración

| Tabla             | Qué guarda                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `admin_audit_log` | Actividad: cuentas, torneos, eventos, sedes y acciones administrativas. La escriben triggers y la Edge Function. |
| `app_errors`      | Errores inesperados de la app, agrupados por huella, con cuántas veces pasaron y si están resueltos.             |
| `feedback`        | Comentarios enviados desde la portada: tipo, mensaje, nombre y correo opcional (o la cuenta) y si ya se atendió. |

Vistas (`security_invoker`, respetan la RLS de quien consulta): `latest_login_accesses` (último acceso por cuenta) y `published_tournament_snapshot` (sin uso en la app).

## Quién puede qué

| Datos                                                     | Dueño                                         | `admin` | `super_admin`                                         | Sin sesión u otras cuentas                                           |
| --------------------------------------------------------- | --------------------------------------------- | ------- | ----------------------------------------------------- | -------------------------------------------------------------------- |
| `profiles`                                                | Lee; cambia nombre, apodo, foto y visibilidad | Lee     | Lee; el resto por Edge Function                       | Nada; solo lo que devuelven `get_public_profile` y `get_player_card` |
| `tournaments`                                             | Todo sobre los suyos                          | Lee     | Todo                                                  | Fila de los públicos; el resto por `get_public_tournament`           |
| `players`, `rounds`, `pods`, `pod_players`, `pod_results` | Todo en sus torneos                           | Lee     | Todo                                                  | Nada directo                                                         |
| `pod_reports`                                             | Lee y revisa, por RPC                         | —       | Por RPC                                               | Nada; quien juega la mesa solo envía, por RPC                        |
| `events`, `event_exceptions`                              | Lee; cambia por RPC                           | Lee     | Lee; oculta, quita la imagen y corrige textos por RPC | Por `get_event` y `list_events`                                      |
| `venues`                                                  | Todo sobre las suyas                          | Lee     | Lee y corrige; oculta por RPC                         | Las públicas, por `list_public_venues` y `get_public_venue`          |
| `decks`                                                   | Todo sobre los suyos                          | —       | —                                                     | Nada                                                                 |
| `friendships`                                             | Las suyas, por RPC                            | —       | —                                                     | Nada; un rechazo no se le dice a quien envió la solicitud            |
| `venue_follows`                                           | Las que sigue, por RPC                        | —       | —                                                     | Nada; quien administra la sede solo sabe cuántos la siguen           |
| `venue_permissions`                                       | Los que pidió y los de sus sedes, por RPC     | —       | —                                                     | Nada                                                                 |
| `tournament_join_links`                                   | Por RPC                                       | —       | Por RPC                                               | Solo con el token o el código                                        |
| `admin_audit_log`                                         | —                                             | Lee     | Lee                                                   | Nada                                                                 |
| `app_errors`                                              | —                                             | —       | Lee y resuelve                                        | Solo envía, con `report_app_error`                                   |
| `feedback`                                                | —                                             | —       | Lee, marca como atendido y borra                      | Solo envía, con `send_feedback`                                      |
| `login_accesses`, `failed_login_attempts`                 | —                                             | —       | Por Edge Function o RPC                               | Nada                                                                 |

Las reglas se apoyan en `is_organizer()`, `is_admin()` (incluye a `super_admin`), `is_super_admin()` e `is_tournament_owner(id)`. Un rol sin confirmar (`role_locked = false`) no puede organizar ni inscribirse.

## Funciones que llama la app

`anon` marca las que se pueden llamar sin sesión porque alimentan páginas públicas o el registro. Las demás piden una sesión o, sin ella, no devuelven nada.

| Área                  | Funciones                                                                                                                                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Páginas públicas      | `get_public_tournament`, `get_public_profile`, `get_public_venue`, `get_event`, `get_joinable_tournament` (anon)                                                                                                                                                  |
| Registro y cuenta     | `is_nickname_available` (anon), `record_legal_consent`, `complete_signup_role`, `set_profile_role` (`super_admin`)                                                                                                                                                |
| Torneos               | `save_tournament_snapshot`, `delete_tournament`, `save_player_pairs` (respetan la RLS de quien llama), `set_tournament_image`, `set_tournament_winners_image`                                                                                                     |
| Invitaciones          | `create_or_rotate_tournament_join_link`, `get_tournament_join_link`, `get_tournament_join_code`, `revoke_tournament_join_link`, `join_tournament`                                                                                                                 |
| Jugador               | `get_my_player_tournaments`, `get_my_player_statistics`, `get_my_player_tournament_results`, `get_my_recent_results`, `get_my_player_win_times`, `get_my_player_win_methods`, `get_my_events`, `set_my_tournament_deck`                                           |
| Resultados de la mesa | `get_table_reports`, `review_table_report` (quien organiza), `get_my_table_statistics` (jugador); la app Life Counter usa `get_my_tournament_table` y `send_table_report`                                                                                         |
| Amigos                | `get_my_friends`, `count_friend_requests`, `get_player_card`, `send_friend_request`, `answer_friend_request`, `cancel_friend_request`, `remove_friend`                                                                                                            |
| Eventos y sedes       | `list_events`, `save_event`, `cancel_event_date`, `delete_event`, `set_event_image`, `list_public_venues`, `list_public_tournaments`, `list_venue_areas`, `get_my_last_event`, `get_followed_venues`, `set_venue_follow` (jugador), `get_venue_followers` (dueño) |
| Compartir sedes       | `find_similar_venues`, `request_venue_permission`, `get_shared_venues` (también la administración), `get_venue_permissions`, `count_venue_requests`, `answer_venue_request`, `remove_venue_permission`                                                            |
| Administración        | `admin_access_stats`, `admin_failed_logins`, `admin_set_event_hidden`, `admin_set_venue_hidden`, `admin_remove_event_image`, `admin_update_event`                                                                                                                 |
| Errores               | `report_app_error` (anon)                                                                                                                                                                                                                                         |
| Comentarios           | `send_feedback` (anon)                                                                                                                                                                                                                                            |

Lo interno de eventos (calendario, resúmenes, auditoría) y el cálculo de los desempates (`tie_key`, `table_milliseconds`) viven en el esquema `event_internal`, fuera de la API. `account_id_for_email` solo la usa la Edge Function.

### Edge Function `admin-users`

`supabase/functions/admin-users/`: `handler.ts` identifica a quien llama y reparte (`index.ts` solo la arranca). Sin sesión, solo `log-login-failure`; con sesión, `log-login` y `delete-self`, siempre sobre la propia cuenta; el resto (`list`, `history`, `create`, `update`, `suspend`, `unsuspend`, `delete`) pasa antes por `requireSuperAdmin` (`session.ts`). La versión de `supabase-js` está fijada en `deno.json`: al subirla, hay que volver a desplegar.

## Reglas que cuida la base

- **Mesas**: un jugador no se repite en una ronda (`prevent_duplicate_round_assignment`).
- **Mesas libres**: nadie se sienta en dos mesas en juego del mismo torneo (`event_internal.guard_free_table`, también al reabrir una) ni se arma una en un torneo finalizado.
- **Parejas fijas**: una pareja son dos personas del mismo torneo y no se separa si ya está en una ronda (`event_internal.guard_pair`). En mesas libres, cada mesa son dos parejas completas (`event_internal.guard_free_pairs`).
- **Jornadas de eventos**: solo se inscriben cuentas y no se mezclan sus jugadores, mesas ni rondas con otro torneo (`event_internal.guard_*`).
- **Inscripciones**: solo se vinculan cuentas `player`; su nombre y su foto se copian del perfil y no se editan desde el torneo.
- **Rondas**: no se crean con nombres repetidos sin resolver, y guardar una ya vencida la cierra.
- **Torneos**: hasta 50 sueltos por organizador, contando los terminados; las jornadas de eventos no cuentan. Hasta 12 rondas (también cada evento; mesas libres no tiene máximo), 120 caracteres de nombre y 50 de formato, y nunca más jugadores que su cupo. Lo que ya pasaba un límite se conserva (`event_internal.guard_*`, migración `20270126120000_limites.sql`).
- **Cuentas**: hasta 10 sedes por organizador, 10 eventos activos y 20 mazos por jugador. Los topes de la web están en `src/domain/tournamentLimits.ts`: si cambia uno, cambia los dos.
- **Actividad**: altas, bajas y cambios de rol, torneos, eventos y sedes se anotan con triggers.

## Tareas programadas (`pg_cron`)

| Tarea                        | Cada      | Qué hace                                                                     |
| ---------------------------- | --------- | ---------------------------------------------------------------------------- |
| `complete-expired-rounds`    | 5 minutos | Termina las rondas con más de 48 horas activas.                              |
| `finalize-idle-tournaments`  | 1 hora    | Finaliza torneos completos hace 24 horas o sin actividad desde hace 30 días. |
| `generate-event-tournaments` | 5 minutos | Crea la jornada del día de cada evento y marca las que no se jugaron.        |

## Storage

Cuatro buckets públicos, con imágenes JPG, PNG o WebP de hasta 2 MB: `profile-avatars` (una carpeta por cuenta), `event-images`, `tournament-images` y `venue-images` (una carpeta por evento, torneo o sede; las sube quien organiza y un `super_admin` puede borrarlas).

## Al cambiar la base

1. Una migración nueva y fechada (skill `migracion`); las aplicadas no se editan.
2. `npx vitest run --project base` la aplica con las demás y revisa permisos y RLS.
3. El usuario la aplica en el SQL Editor y se regeneran los tipos con `npm run types:supabase`.
4. Si agrega una tabla, una función o un permiso, actualiza este documento.
