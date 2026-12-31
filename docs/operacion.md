# Operación

Notas internas para mantener EDH Tournaments en producción: Supabase, migraciones y despliegue. Este repositorio no tiene licencia abierta (ver [LICENSE](../LICENSE)).

## Variables de entorno

Están en [.env.example](../.env.example). Todas son públicas y terminan en el navegador:

| Variable                  | Para qué                                                               |
| ------------------------- | ---------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`       | URL del proyecto de Supabase.                                          |
| `VITE_SUPABASE_ANON_KEY`  | Clave anónima pública.                                                 |
| `VITE_PUBLIC_APP_URL`     | Base de los enlaces compartidos: invitaciones, QR y perfiles públicos. |
| `VITE_TURNSTILE_SITE_KEY` | Clave pública opcional de Cloudflare Turnstile.                        |
| `VITE_GOOGLE_CLIENT_ID`   | Client ID web de Google para el botón oficial (opcional, ver abajo).   |

En producción, `VITE_PUBLIC_APP_URL` debe tener el dominio (por ejemplo `https://edh-tournaments.vercel.app`) o quedar vacía, para usar la dirección desde la que se abre la app. Si dice `http://localhost:5173`, las invitaciones y los perfiles compartidos apuntan a localhost. Para probar invitaciones desde un celular en la misma red, usa la dirección `Network` que muestra Vite.

Nunca pongas la clave `service_role` en el frontend ni en `.env.local`.

Sin las variables de Supabase, la app arranca en modo demo con `localStorage` y un torneo de ejemplo. `/muestrario` muestra los componentes y solo responde en `localhost`.

## Supabase

1. Vincular el proyecto y aplicar las migraciones:

   ```bash
   npx supabase login
   npx supabase link --project-ref REF_DEL_PROYECTO
   npx supabase db push
   ```

2. En **Authentication**, agregar las URL de redirección del entorno, incluidas `/auth/confirmed` y `/reset-password` (y el callback de Google).
3. Desplegar la Edge Function de gestión de usuarios:

   ```bash
   npx supabase functions deploy admin-users --no-verify-jwt
   ```

   Está partida en varios archivos dentro de `supabase/functions/admin-users/`; el comando los sube juntos. Solo usa la API de administración después de verificar el rol de quien llama; Supabase le entrega la clave `service_role` de forma segura en ejecución.

4. Promover el primer `super_admin` desde el SQL Editor con el UUID de **Authentication > Users**:

   ```sql
   update public.profiles
   set role = 'super_admin'
   where id = 'UUID-DEL-USUARIO';
   ```

### Inicio de sesión con Google sin el dominio de Supabase

Con `VITE_GOOGLE_CLIENT_ID`, «Continuar con Google» usa el botón oficial de Google: la sesión se abre en la propia página con `signInWithIdToken` y Google no muestra `TU-PROYECTO.supabase.co`. Sin la variable, se usa la redirección por Supabase de siempre. Ver [ADR 0008](decisions/0008-google-sin-dominio-de-supabase.md).

1. En **Google Cloud > APIs y servicios > Credenciales**, abrir el cliente OAuth web que ya usa Supabase y, en **Orígenes autorizados de JavaScript**, agregar `http://localhost`, `http://localhost:5173` y el dominio de producción (por ejemplo `https://edh-tournaments.vercel.app`).
2. En **Google Cloud > Pantalla de consentimiento de OAuth (Branding)**, poner el nombre «EDH Tournaments» y, si se quiere, el logo.
3. En Supabase, **Authentication > Sign In / Providers > Google**, agregar el mismo Client ID en **Client IDs** (autorizados) si no está.
4. Poner el Client ID en `VITE_GOOGLE_CLIENT_ID` (en `.env.local` y en Vercel) y volver a desplegar.

`vercel.json` ya permite los scripts y marcos de `accounts.google.com/gsi` y envía el origen como referrer (`strict-origin-when-cross-origin`), que el botón necesita.

### Seguridad en producción

1. En **Authentication > Sign In / Providers**, activar la confirmación de correo y limitar los enlaces de un solo uso a una hora o menos.
2. En **Authentication > Password security**, exigir al menos 8 caracteres y activar la protección contra contraseñas filtradas si el plan lo permite.
3. Crear un widget de Cloudflare Turnstile por dominio, poner su clave pública en `VITE_TURNSTILE_SITE_KEY` y, en **Authentication > Bot and Abuse Protection**, activar Turnstile para registro, inicio de sesión y recuperación de contraseña, guardando la clave secreta.
4. En **Authentication > Rate Limits**, ajustar los límites al tráfico esperado; activar MFA para administradores.
5. En **Authentication > Emails > SMTP Settings**, conectar un servicio de correo propio (con Gmail: `smtp.gmail.com`, puerto 465 y una contraseña de aplicación). Sin él, el límite es de 2 correos por hora para todo el proyecto. La documentación de Supabase dice además que solo escribe a miembros del equipo; en este proyecto la recuperación sí llegó a un correo de fuera, pero no conviene depender de eso.

La migración `20261117130000_endurecer_registro.sql` también quita la búsqueda pública de cuentas por correo y limita las RPC de cuenta a solicitudes autenticadas.

### Migraciones

`supabase/migrations/` parte de seis archivos temáticos (esquema, cuentas y roles, torneos, invitaciones, perfil y seguridad) que consolidan el historial anterior; ver [ADR 0004](decisions/0004-consolidacion-de-migraciones.md). Las migraciones aplicadas no se editan: cada cambio va en una migración nueva y fechada. Al 2026-12-28 todas las de la tabla están aplicadas en producción; las notas de abajo sirven para montar otro entorno. El esquema resultante está en [base-de-datos.md](base-de-datos.md). Las posteriores se aplican con `npx supabase db push` o pegándolas **en orden** en el SQL Editor:

| Migración                                        | Agrega                                  |
| ------------------------------------------------ | --------------------------------------- |
| `20261030120000_apodo_de_jugador`                | Apodo público.                          |
| `20261030130000_historial_de_jugador`            | Historial del jugador.                  |
| `20261102120000_desempates_de_clasificacion`     | Desempates de la clasificación.         |
| `20261102130000_tiempo_de_mesa`                  | Tiempo en que terminó cada mesa.        |
| `20261102140000_tiempos_de_jugador`              | Tiempos de victoria del jugador.        |
| `20261102150000_cierre_automatico_de_torneos`    | Cierre automático de rondas y torneos.  |
| `20261102160000_mazos`                           | Mis mazos.                              |
| `20261102170000_mazo_por_torneo`                 | Mazo por inscripción.                   |
| `20261102180000_permisos_de_perfil`              | Permisos de columnas del perfil.        |
| `20261117120000_reglas_de_partida`               | Reglas de kills y primera sangre.       |
| `20261117130000_endurecer_registro`              | Registro endurecido.                    |
| `20261126120000_consola_admin`                   | Consola de administración.              |
| `20261127120000_borrar_torneo_sin_scoring_rules` | Arreglo al borrar torneos.              |
| `20261128120000_forma_de_victoria`               | Regla de forma de victoria.             |
| `20261128130000_formas_de_victoria_del_jugador`  | Formas de victoria del jugador.         |
| `20261128140000_reglas_del_torneo`               | Bracket máximo y etiquetas.             |
| `20261129130000_perfil_publico`                  | Perfil público del jugador.             |
| `20261201120000_actividad_completa`              | Actividad completa en Administración.   |
| `20261223120000_eventos`                         | Eventos y jornadas automáticas.         |
| `20261224120000_sedes`                           | Sedes por organizador.                  |
| `20261225120000_directorio_de_sedes`             | Sedes públicas y nombres por jornada.   |
| `20261226120000_nombre_por_fecha`                | Jornadas «Fecha 6 de 8».                |
| `20261227120000_eliminar_evento`                 | Eliminar eventos finalizados.           |
| `20261228120000_imagen_de_evento`                | Imagen o cartel del evento.             |
| `20261229120000_idioma_del_evento`               | Nombre de jornada en español o inglés.  |
| `20261230120000_pais_de_la_sede`                 | País de cada sede y región opcional.    |
| `20261231120000_eventos_en_administracion`       | Eventos y sedes en Administración.      |
| `20261231130000_eventos_del_jugador`             | Mis eventos en las estadísticas.        |
| `20270101120000_cerrar_tarea_de_torneos`         | Cierra una tarea interna a la API.      |
| `20270102120000_errores_de_la_app`               | Errores de la app en Administración.    |
| `20270116120000_resultados_de_mesa`              | Resultados enviados desde Life Counter. |
| `20270117120000_foto_de_los_ganadores`           | Foto de los ganadores.                  |
| `20270118120000_orden_de_desempate`              | Desempate elegido por torneo y evento.  |
| `20270119120000_seguir_sedes`                    | Seguir sedes y último evento en Inicio. |
| `20270120120000_mazo_hasta_jugar`                | Mazo por jugador y enlace opcional.     |

Para Eventos, aplica `20261223120000_eventos.sql` en el SQL Editor después de las anteriores. Comprueba que el trabajo `generate-event-tournaments` está activo en Cron. Al guardar un evento para hoy se crea su primera jornada sin esperar al siguiente ciclo.

Para Mis sedes, publica primero la versión compatible del formulario y luego ejecuta `20261224120000_sedes.sql` en el SQL Editor. La migración convierte las ubicaciones existentes en sedes y exige `venueId` al guardar un evento. Recarga los formularios abiertos antes del cambio. Comprueba en `/sedes` que los lugares existentes aparecen en la cuenta de su organizador y en `/eventos` que se pueden reutilizar. Regenera los tipos con `npm run types:supabase` una vez actualizada la base.

Para el directorio, ejecuta después `20261225120000_directorio_de_sedes.sql`. Todas las sedes quedan privadas hasta que su organizador las publique en `/sedes`. Comprueba con una sede pública que aparece en Explorar y que `/s/:id` abre sin sesión.

Para usar sedes de otros países, ejecuta `20261230120000_pais_de_la_sede.sql` antes de publicar la versión que las pide. Las sedes existentes quedan en Costa Rica; si alguna no lo es, su organizador la corrige en `/sedes`.

Para ver y moderar eventos y sedes en `/admin`, ejecuta `20261231120000_eventos_en_administracion.sql`. Hasta entonces, esas dos secciones avisan que falta la migración y el resto de la consola funciona igual.

Para mostrar «Mis eventos» en las estadísticas del jugador, ejecuta `20261231130000_eventos_del_jugador.sql`. Hasta entonces, esa sección no aparece.

Para recibir los errores de la app en Administración → Errores, ejecuta `20270102120000_errores_de_la_app.sql`. Hasta entonces la app funciona igual, pero los fallos no se guardan. El código publicado está comprimido: para ubicar una línea del detalle técnico, usa el commit que incluye «Copiar detalle».

Para Amigos, ejecuta `20270115120000_amigos.sql` antes de publicar la versión que los incluye. Los perfiles que eran privados pasan a «Mis amigos»; los públicos siguen públicos. Comprueba que `/amigos` abre y que un perfil ajeno sale como «Perfil privado» hasta que se aceptan.

Para recibir los resultados que envían las mesas desde Life Counter, ejecuta `20270116120000_resultados_de_mesa.sql`. Hasta entonces Rondas funciona igual, sin el aviso «Por confirmar» ([decisión 0020](decisions/0020-resultados-enviados-por-la-mesa.md)).

Para la foto de los ganadores, ejecuta `20270117120000_foto_de_los_ganadores.sql` y vuelve a desplegar `admin-users`, que la borra con la cuenta. Hasta entonces, Clasificación no ofrece agregarla.

Para elegir el desempate, ejecuta `20270118120000_orden_de_desempate.sql` antes de publicar la versión que lo ofrece. Los torneos y eventos que existen siguen con kills y fuerza de oponentes. Es obligatoria: los torneos nuevos arrancan desempatando por tiempo de victoria y, sin ella, crearlos da error ([decisión 0021](decisions/0021-orden-de-desempate.md)).

Para seguir sedes, ejecuta `20270119120000_seguir_sedes.sql`. Hasta entonces la app funciona igual, sin el botón «Seguir» ni el último evento en Inicio ([decisión 0022](decisions/0022-seguir-sedes.md)).

Para elegir mazo al llegar tarde y guardar mazos sin enlace, ejecuta `20270120120000_mazo_hasta_jugar.sql` **antes** de publicar: sin ella, guardar un mazo sin enlace da error.

Para compartir sedes, ejecuta `20270123120000_compartir_sedes.sql`. Hasta entonces la app funciona igual, sin preguntar si la sede ya existe ni poder pedir permiso ([decisión 0026](decisions/0026-compartir-sedes.md)).

La app sigue funcionando mientras las más nuevas están pendientes: la forma de victoria, las reglas del torneo y el perfil público se ocultan hasta que se aplica su migración.

## Despliegue

En Vercel: configurar las variables `VITE_` del proyecto y publicar `dist/`. [vercel.json](../vercel.json) sirve el HTML propio de cada página pública y `app.html` en las demás rutas, para el enrutamiento del navegador. Vercel Web Analytics se activa solo al desplegar.

### App instalable (PWA)

Cada build genera `manifest.webmanifest`, `sw.js` y `registerSW.js` en `dist/`. Después de un despliegue, quien tenga la app abierta recibe la versión nueva al volver a abrirla o recargar (el service worker nuevo se activa solo). Para probarla en local hay que usar el build (`npm run build` y `npx vite preview`), porque en `npm run dev` el service worker está apagado. Si cambia el logo, hay que regenerar los PNG de `public/icons/` (192, 512, maskable 512 con fondo y apple-touch 180).
