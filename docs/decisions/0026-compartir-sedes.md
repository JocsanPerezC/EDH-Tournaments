# 0026. Compartir una sede con permiso

Fecha: 2026-12-31

## Contexto

En una misma tienda pueden organizar varias personas, pero cada sede era de una sola cuenta ([decisión 0013](0013-sedes.md)): la segunda tenía que crearla otra vez. Explorar mostraba la tienda repetida y quien la seguía ([decisión 0022](0022-seguir-sedes.md)) solo se enteraba de una parte. Obligar a que el nombre fuera único no sirve: hay tiendas distintas que se llaman igual, y una misma se puede escribir de varias formas.

## Decisión

- **Una sede sigue siendo de una cuenta y las demás piden permiso para usarla.** Quien la administra acepta o rechaza en «Mis sedes». Con el permiso se pueden poner ahí torneos y eventos, no editar la sede.
- **Al agregar una sede se pregunta «¿Es esta?», sin obligar.** `find_similar_venues` busca entre las públicas de otras cuentas: a menos de 100 metros del punto, o con un nombre parecido (sin tildes ni mayúsculas) en la misma ciudad. Si la persona dice que es otro lugar, se crea.
- **Las privadas quedan fuera:** no se sugieren ni se piden. Al agregar una privada solo se compara el nombre. Si una sede compartida pasa a ser privada, quien ya tenía permiso la conserva.
- **Un disparador reemplaza a la clave compuesta (dueño, sede).** `guard_venue_use` exige en `events` y `tournaments` que la sede sea propia o tenga permiso aceptado. Vale para cualquier vía de guardado.
- **Quitar el permiso no borra nada.** Los torneos terminados se quedan en la página de la sede; los que faltan quedan sin sede. Un evento siempre necesita una, así que sus eventos sin terminar, con todas sus fechas, pasan a una copia privada en su cuenta. Un torneo terminado que se reabre queda sin sede. Borrar la sede o la cuenta que la administra hace lo mismo, también con lo terminado.
- **El rechazo sí se dice,** al contrario que en Amigos ([decisión 0019](0019-amigos.md)): quien pidió necesita saberlo para crear la suya. Puede volver a pedir a los 30 días.

## Consecuencias

- `venue_permissions` no tiene permisos directos. Las funciones devuelven el id del permiso, el apodo y la foto de la otra cuenta. La dirección y el contacto de una sede ajena privada solo llegan con el permiso aceptado, también en un evento que se quedó en ella al terminar.
- Una función nueva no puede suponer que una sede y su evento o torneo son de la misma cuenta. La página de una sede oculta lo de un organizador suspendido.
- Las solicitudes se avisan en el menú (`src/state/pendingRequests.ts`), no por correo. Cada cuenta puede tener 20 sin responder.
- La app funciona con o sin `20270123120000_compartir_sedes.sql`; sin ella no pregunta ni ofrece compartir. En modo demo hay una sola cuenta, así que tampoco sale.
- Las sedes que ya estaban repetidas siguen separadas: unirlas queda para otra decisión.
