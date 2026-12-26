# Copias de seguridad

El plan actual de Supabase no hace copias automáticas (revisado el 2026-12-26). La copia se hace a mano desde una computadora con el repo:

```bash
npx supabase login   # solo la primera vez
npm run respaldo
```

Solo lee la base. Conviene correrlo una vez por semana, después de un torneo importante y **antes de aplicar una migración**.

## Qué guarda

Una carpeta por copia en `EDH-respaldos`, dentro de la carpeta del usuario y fuera del repo:

- `datos.json`: todas las tablas de `public` y las cuentas (`auth.users` y `auth.identities`), tomadas en el mismo instante.
- `restaurar.sql`: el SQL que devuelve esos datos.
- `imagenes/`: fotos de perfil y carteles de eventos.

Antes de terminar, restaura la copia en un Postgres en memoria con las migraciones del repo y compara fila por fila. Si algo falla, la carpeta queda con el nombre `…-incompleta`. Una tabla nueva de `public` entra sola.

**Contiene correos y contraseñas cifradas.** No va al repo (es público) ni a un sitio compartido. Una segunda copia en un disco externo protege también si falla la computadora.

No guarda las sesiones abiertas, la verificación en dos pasos, la configuración del panel de Supabase (Auth, Google, captcha, correos) ni los secretos de las Edge Functions.

Para volver a probar una copia guardada: `npm run respaldo -- --probar <carpeta>`.

## Restaurar

Siempre en un **proyecto nuevo de Supabase**, nunca sobre el actual: `restaurar.sql` se niega a correr si ya hay cuentas y, si algo falla, no deja nada a medias.

1. Crear el proyecto y aplicar las migraciones hasta la fecha de la copia ([operacion.md](operacion.md)).
2. Cargar los datos: `npx supabase db query --remote=<proyecto nuevo> --file <carpeta>/restaurar.sql`.
3. Subir el contenido de `imagenes/` a los buckets `profile-avatars`, `event-images`, `tournament-images` y `venue-images`, con las mismas rutas. Las direcciones guardadas en la base apuntan al proyecto anterior: hay que cambiarlas por las del nuevo.
4. Configurar Auth, desplegar la Edge Function y poner las variables del proyecto nuevo en Vercel.

El paso de los datos está probado en memoria con cada copia; el recorrido completo en un proyecto nuevo todavía no se ha ensayado.
