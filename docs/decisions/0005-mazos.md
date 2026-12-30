# ADR 0005: mazos

- Estado: aceptada
- Fecha: 2026-11-02 (enlace opcional y mazo fijo por jugador desde el 2026-12-30, migración `20270120120000_mazo_hasta_jugar.sql`)

## Enlaces de Moxfield o Archidekt, no listas importadas

### Decisión

"Mis mazos" (hoy en la pestaña Mazos de `/perfil`, tabla `decks` con RLS por dueño) guarda el nombre del mazo y, opcionalmente, su **enlace** y el comandante. No se lee ni se copia la lista de cartas: Moxfield no tiene una API pública y sus accesos no oficiales se bloquean o cambian sin aviso. Solo se aceptan enlaces de mazo de `moxfield.com/decks/<id>` y `archidekt.com/decks/<número>`; `src/lib/decks/deckValidation.ts` los valida y normaliza, y la base repite la regla con un `CHECK`.

### Consecuencias

- La lista completa se consulta en el sitio de origen con "Ver en Moxfield" o "Ver en Archidekt".
- Si en el futuro se quiere importar la lista, Archidekt tiene una API pública; Moxfield requeriría pedir acceso.

## Comandante desde Scryfall, en el navegador

### Decisión

El comandante se busca con la API pública de Scryfall directamente desde el navegador (`src/lib/decks/scryfall.ts`), sin clave ni backend propio: permite CORS y no requiere autenticación. La búsqueda espera a que se deje de escribir (300 ms) para respetar su límite de solicitudes. Del resultado se guardan el nombre, la URL del recorte de arte (`art_crop`) y la identidad de color en orden WUBRG.

### Consecuencias

- El arte se sirve desde los servidores de Scryfall; si cambian la URL, la tarjeta muestra el reverso genérico.
- Si Scryfall no responde, el mazo se puede guardar igual, sin comandante.
- El artista no se guarda: donde el arte es protagonista (las estadísticas) se consulta con el id que lleva la URL de la imagen, todas las cartas en una petición (`loadArtists`).

## "Foto" del mazo en cada inscripción

### Decisión

Elegir un mazo para un torneo es opcional y lo hace el propio jugador con la RPC `set_my_tournament_deck`, que solo acepta mazos propios en torneos donde está inscrito. En vez de enlazar al mazo, copia sus datos en la inscripción (`players.deck_name`, `deck_url`, `deck_commander`, `deck_commander_image`, `deck_colors`; `deck_id` queda como referencia con `ON DELETE SET NULL`). Cada jugador lo puede cambiar hasta que empieza la primera ronda en la que tiene mesa (`tournament_deck_locked`), y la base lo rechaza después: quien se une con el torneo en marcha también alcanza a elegirlo.

### Consecuencias

- El historial de un torneo muestra con qué se jugó ese día, aunque luego el mazo se edite o se borre.
- El organizador no elige ni cambia el mazo de un jugador; los participantes manuales no tienen mazo.
- La vista pública expone el mazo de cada jugador (sin su id interno), igual que su nombre y su foto.
