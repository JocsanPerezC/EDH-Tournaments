# 0017. Registro de errores

Fecha: 2026-12-25

## Contexto

Si algo le fallaba a alguien, solo se sabía si lo contaba: el error quedaba en la consola de su navegador.

## Decisión

- Los errores se guardan en la propia base (`app_errors`) y se ven en Administración → Errores. No se contrata un servicio externo como Sentry: no suma peso ni un proveedor que reciba datos de los jugadores.
- La app avisa tres clases: una pantalla que se cae (`render`), un error de JavaScript que nadie atrapó (`script`) y una respuesta inesperada de Supabase (`request`). Las peticiones se vigilan en un solo punto, el `fetch` del cliente, porque casi todas las pantallas atrapan sus errores para mostrar un aviso.
- `requestFailure` (`src/lib/errors/failures.ts`) descarta lo previsto: reglas propias, datos repetidos, sesión vencida o contraseña incorrecta.
- `report_app_error` se puede llamar sin sesión, porque las páginas públicas también fallan. Agrupa por clase, pantalla y mensaje, admite 100 errores distintos por día y borra los que llevan 90 días sin repetirse. La base quita correos, identificadores, tokens y códigos de inscripción antes de guardar.
- Solo `super_admin` los lee y los marca como resueltos. Un error resuelto que se repite vuelve a pendientes.

## Consecuencias

- No hay avisos por correo ni al celular: hay que abrir la consola. El menú muestra cuántos hay pendientes.
- Un fallo por falta de conexión no se registra, y uno durante una caída total de Supabase tampoco se puede guardar.
- Se guarda la última cuenta afectada, para poder preguntarle; por eso la política de privacidad menciona el registro.
- Si aparece un código de error que en realidad es una validación, se agrega a `EXPECTED_CODES`.
