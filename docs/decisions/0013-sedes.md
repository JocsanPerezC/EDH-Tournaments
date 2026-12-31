# 0013. Sedes reutilizables por organizador

Fecha: 2026-12-24

## Contexto

Una misma tienda puede organizar varias ligas y torneos. Guardar una copia de la dirección en cada serie obliga a corregir los datos varias veces y puede dejar eventos con indicaciones distintas.

## Decisión

La migración `20261224120000_sedes.sql` agrupa las ubicaciones idénticas de cada organizador y las convierte en filas de `venues`. Verifica los datos antes de retirar las columnas de ubicación de `events`. La clave compuesta por dueño y sede impide vincular un evento a la sede de otra cuenta (desde la [decisión 0026](0026-compartir-sedes.md), se puede con permiso).

El organizador puede señalar un punto en un mapa de Leaflet con [mapas de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) o usar la ubicación de su dispositivo. Ambas opciones son voluntarias. No se necesita un servicio de búsqueda de direcciones ni una clave de mapas.

## Consecuencias

- El directorio es privado (cambió con la [decisión 0014](0014-directorio-de-sedes.md)). Cada evento comparte los datos de su sede con quienes puedan verlo, incluidos el punto y los datos de contacto opcionales.
- Corregir una sede actualiza también los eventos pasados que la usan. Para trasladar solo una serie, el organizador elige otra sede en ese evento.
- Una sede vinculada queda protegida frente al borrado. Al eliminar la cuenta del organizador se eliminan sus eventos y sedes.
- Al abrir el mapa, el navegador solicita las imágenes de la zona visible a OpenStreetMap. Se conserva la atribución y la caché HTTP del navegador. Si no hay conexión o el proveedor no responde, se puede guardar la sede con su dirección.
