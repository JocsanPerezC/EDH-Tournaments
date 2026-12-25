# 0015. Sedes de cualquier país

Fecha: 2026-12-24

## Contexto

Las sedes pedían provincia y cantón y no guardaban el país. Quien organiza fuera de Costa Rica no sabía qué escribir, Explorar mezclaba lugares de todo el mundo y dos ciudades con el mismo nombre no se distinguían.

## Decisión

- `venues.country` guarda el código ISO de dos letras. `src/domain/countries.ts` tiene la lista y pide los nombres a `Intl` en el idioma activo. Las sedes anteriores quedan en `CR`; un dato sin país se lee como `CR` (`countryOf`).
- Un solo formulario para todos los países. `province` guarda la provincia, el estado o la región y es opcional; `canton` guarda la ciudad o el cantón y es obligatorio. Se conservan los nombres de las columnas.
- No hay listas de regiones ni ciudades por país. `list_venue_areas` sugiere las que ya se escribieron en sedes propias o públicas.
- El país se sugiere por la zona horaria del dispositivo, sin pedir la ubicación, y no se guarda en la cuenta.
- Explorar busca por cercanía, como el localizador de Magic Companion, y no pide país ni región: se elige una ciudad o la ubicación del dispositivo, y opcionalmente una distancia máxima. Las ciudades y su punto medio salen de las sedes públicas ya marcadas en el mapa (`src/domain/places.ts`), sin un servicio de mapas externo. Sin elegir un lugar, van primero los resultados del propio país.
- Un lugar sin punto público se ordena por el centro de su ciudad y no muestra distancia.
- El nombre del país se muestra solo si es distinto al de quien mira; el enlace a Google Maps siempre lo lleva.

## Consecuencias

- La migración `20261230120000_pais_de_la_sede.sql` debe aplicarse antes de publicar. Sin ella, la app sigue leyendo y guardando sedes de Costa Rica, pero rechaza las de otros países en lugar de perder el dato.
- Una ciudad sin sedes marcadas no aparece en «Cerca de»; ahí sirve la ubicación del dispositivo.
- El precio de un evento sigue siendo texto libre; no se convierten monedas.
