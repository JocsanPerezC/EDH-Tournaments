# Sistema de diseño

## Propósito

Esta guía conserva la identidad de Torneos TCG al diseñar o modificar pantallas. La interfaz debe sentirse lúdica, clara y orientada a administrar torneos sin perder legibilidad en datos densos.

## Principios

- Prioriza información de torneo, acciones claras y tablas legibles.
- Mantén una sola acción primaria visible por contexto.
- Usa detalles juguetones con moderación; la información debe dominar sobre la decoración.
- Reutiliza patrones existentes antes de introducir componentes, colores o efectos nuevos.

## Fundamentos visuales

| Elemento                 | Uso                                                                            |
| ------------------------ | ------------------------------------------------------------------------------ |
| Fondo                    | Crema `#FCFAEC` con el patrón `edh-bg-pattern.svg`, o el que elija cada quien. |
| Superficies              | Blanco cálido `#FFFFFF` para tarjetas y secciones.                             |
| Texto y bordes           | Negro suave `#111111`.                                                         |
| Acción principal         | Verde `#21B876`.                                                               |
| Navegación e información | Azul `#3D5AFB`.                                                                |
| Superficie secundaria    | Crema grisácea `#F2F0E5`.                                                      |
| Estados apagados         | Gris cálido `#6B675C`.                                                         |
| Bordes suaves            | `#E7E2D2`.                                                                     |
| Acción destructiva       | Rojo `#C1272D`.                                                                |
| Acento excepcional       | Violeta `#5B1FE0`.                                                             |

### Tokens

Declarados en `src/styles/base.css`. En CSS se usan con `var()`. Los colores también existen como utilidades de Tailwind (`bg-paper`, `text-ink-soft`, `border-border-strong`…).

| Token                 | Valor                              | Uso                                         |
| --------------------- | ---------------------------------- | ------------------------------------------- |
| `--ink-soft`          | `#514D45`                          | Texto secundario sobre superficies claras.  |
| `--primary-strong`    | `#168050`                          | Texto verde y estados de éxito.             |
| `--primary-hover`     | `#1B9563`                          | Hover de la acción principal.               |
| `--danger-text`       | `#A44840`                          | Texto de error y avisos suaves.             |
| `--border-strong`     | `#DED6C5`                          | Borde de paneles y campos.                  |
| `--paper`             | `#FFFDF7`                          | Fondo de paneles.                           |
| `--highlight`         | `#FFF6CB`                          | Resaltado amarillo.                         |
| `--accent-soft`       | `#E9EDFF`                          | Fondo suave azul.                           |
| `--violet-soft`       | `#EEE9FF`                          | Fondo suave violeta.                        |
| `--success-soft`      | `#E5F7EC`                          | Fondo suave verde.                          |
| `--pastel-sky`        | `#F3F5FF`                          | Tarjeta de métrica celeste.                 |
| `--pastel-mint`       | `#F2FFF7`                          | Tarjeta de métrica menta.                   |
| `--pastel-butter`     | `#FFF7DF`                          | Tarjeta de métrica amarilla.                |
| `--app-radius-sm`     | `0.65rem 0.3rem`                   | Chips, campos y controles pequeños.         |
| `--app-radius-md`     | `1rem 0.4rem`                      | Tarjetas internas y bloques medianos.       |
| `--app-radius-lg`     | `1.35rem 0.65rem`                  | Paneles, modales y tarjetas principales.    |
| `--app-radius-pill`   | `999px`                            | Botones y pastillas.                        |
| `--app-shadow-sm`     | `3px 4px 0 rgba(17, 17, 17, 0.1)`  | Elementos pequeños.                         |
| `--app-shadow-md`     | `5px 6px 0 rgba(17, 17, 17, 0.1)`  | Paneles y tarjetas.                         |
| `--app-shadow-lg`     | `8px 9px 0 rgba(17, 17, 17, 0.12)` | Modales y capas superpuestas.               |
| `--app-text-2xs`      | `0.7rem`                           | Mínimo legible: etiquetas, sellos y pistas. |
| `--app-text-xs`       | `0.75rem`                          | Metadatos y textos de apoyo.                |
| `--app-text-sm`       | `0.8rem`                           | Texto secundario y celdas de tabla.         |
| `--app-text-md`       | `0.875rem`                         | Texto de cuerpo compacto.                   |
| `--app-title-sm`      | `1rem`                             | Subtítulo dentro de una hoja.               |
| `--app-title-md`      | `1.2rem`                           | Título de tarjeta, panel o mesa.            |
| `--app-title-lg`      | `1.4rem`                           | Título de una hoja o pestaña.               |
| `--app-title-xl`      | `clamp(1.6rem, 3.5vw, 2.4rem)`     | Titular destacado dentro de una pantalla.   |
| `--app-title-display` | `clamp(2rem, 4.5vw, 3rem)`         | Título principal de la pantalla.            |

No escribas un `font-size` menor que `--app-text-2xs` (11,2 px) ni un valor suelto entre 0.7 y 0.9rem: usa el token. Para un título nuevo en CSS usa un `--app-title-*`; solo las cifras grandes, la vista pública proyectada y la bitácora de batalla tienen tamaño propio. Los radios, sombras y textos llevan el prefijo `app-` para no pisar `--radius-*`, `--shadow-*` ni `--text-*` de Tailwind, que usan `rounded-*` y `shadow-*`. Usa estos tokens antes de escribir un hex, radio o sombra nuevos.

Además hay familias de color con su propio token: error (`--danger-soft`, `--danger-soft-strong`, `--danger-border`), dorado de victoria (`--gold`, `--gold-text`, `--gold-soft`, `--gold-border`), medallas del podio (`--medal-gold`, `--medal-silver`, `--medal-bronze`, `--medal-bronze-soft`, `--medal-text`), azul (`--accent-text`, `--accent-tint`, `--accent-border`), verde (`--success-tint`, `--success-border`, `--forest`) y `--pastel-lilac`.

### Modo oscuro

Ajustes → «Modo oscuro» pone `html.dark`, que redefine los tokens en `src/styles/base.css` (solo en pantalla: al imprimir se usa el claro). La tinta pasa a crema, así que los bordes marcados y las sombras desplazadas se conservan; las sombras son negras. El landing, Acerca de y las páginas legales siguen en claro.

- No escribas colores sueltos para fondos, bordes o textos: usa un token. Si agregas un token de color, define también su valor dentro de `html.dark`.
- Los colores fijos que valen igual en los dos temas (asientos del contador, pips de color de mazo, `color: #fff` sobre un relleno de color) pueden quedar como están.
- Para un caso puntual, agrega una regla `html.dark …` al final del archivo del área.
- Revisa los cambios en los dos temas: `node scripts/captura.mjs muestrario#<sección> --dark`.

La tipografía base es **Fredoka**. Combina esquinas redondeadas ligeramente irregulares, bordes oscuros de 1.5–2 px y sombras cortas desplazadas. No conviertas esos elementos en un efecto pesado.

## El estándar

Una misma cosa se ve igual en toda la app. Antes de diseñar algo, búscalo aquí; si no está, reutiliza lo más parecido y agrégalo a esta tabla.

### Botones

| Para qué                                         | Cómo se ve                                 | Con qué                                           |
| ------------------------------------------------ | ------------------------------------------ | ------------------------------------------------- |
| La acción principal (una por pantalla o ventana) | Verde, con texto                           | `app-button--primary`                             |
| Compartir                                        | Verde, solo su icono                       | `ShareButton`                                     |
| Cualquier otra acción                            | Blanco con borde, con texto                | `app-button--secondary`                           |
| Editar o corregir                                | Blanco con borde, solo el lápiz            | `app-button--secondary app-button--icon`          |
| Actualizar y «⋯»                                 | Blanco con borde, solo su icono            | `RefreshButton`, `ActionMenu`, `app-button--icon` |
| «⋯» dentro de una fila o tabla                   | Sin borde                                  | `app-button--quiet`                               |
| Abrir una fila                                   | Solo la flecha «›», y se toca toda la fila | `.event-date__go`                                 |
| Terminar, quitar o eliminar                      | Rojo suave, con texto                      | `app-button--danger`                              |
| Ir a otra pantalla desde un título o un texto    | Enlace azul subrayado                      | `.events-link`                                    |

- Una explicación (cómo se generan las rondas, cómo se calcula la clasificación) va dentro del «⋯» de su pantalla, no en un «ⓘ» suelto.
- Los botones de una lista van en una sola fila, a la derecha, con «Actualizar» al final. Cuántos hay va dentro de la tarjeta, junto al buscador.
- El color dice qué hace el botón, no en qué pantalla está: la misma acción lleva el mismo botón en todas.
- Un botón de solo icono lleva `aria-label` y `title`, y el icono a 18 px; con texto, a 16 px.

### Pantallas y tarjetas

| Pieza                | Regla                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Arriba               | La franja: volver, título y algún botón. Nada más.                                                                        |
| Título               | El nombre del torneo o del evento; la sección abierta la marca su pestaña. Una tarjeta no repite el título ni la pestaña. |
| Orden                | Primero lo que toca ahora, luego cómo va y al final los datos fijos.                                                      |
| Tarjeta              | Borde fino y claro (`app-panel`), igual en todas las pantallas.                                                           |
| Borde oscuro         | Solo lo que importa ahora (`.event-moment`) y lo que es un objeto: mesas, cartas, podio, entradas y ventanas.             |
| Color de una tarjeta | Verde, jugándose; azul, lo que viene; dorado, quién ganó.                                                                 |
| Pestañas             | De la página: con línea debajo (`.page-tabs`). Dentro de una sección, para cambiar de tabla: en cápsula (`.tab-switch`).  |
| Nombres              | Una palabra por cosa: «Ajustes» (no «Configuración»), «Clasificación», «Fechas».                                          |

## Superficies y fichas

- Las tarjetas llevan borde claro y la sombra desplazada; las mesas, las cartas y las notas de la bitácora, que son objetos, el borde oscuro: son la identidad.
- **Dentro de una hoja no hay otra caja con borde.** Cada elemento de un grupo (interruptor de reglas, cifra del resumen, récord) es una **ficha**: fondo suave (`--secondary` o el tono pastel que ya tenga) y esquinas redondeadas, sin borde.
- Excepciones: las mesas de juego son objetos: en Rondas, el marco de cada mesa es el propio fieltro (`.game-table`), con su título y sus botones encima, y los números van sin caja en el puesto de cada persona. Las mesas van directo sobre la pantalla, sin marco alrededor; todo lo de la ronda (camino, qué falta, acción que sigue y menú) va junto en una sola tarjeta (`.round-top`), nada suelto sobre el fondo. No agregues otra tarjeta entre la mesa y sus jugadores; la lista de jugadores son filas blancas con borde fino. Al cargar una mesa, cada persona sale una sola vez, con sus puntos y kills (`PodStepper`: se escriben o se cambian con − y +) en su puesto del fieltro o, sin cartas, en su fila.

### La franja de arriba y los caminos

- En toda pantalla con volver hay arriba una **franja** de lado a lado, pegada al borde y sin tarjeta (`src/styles/page-line.css`, `PageLine`), cerrada por una línea oscura. Lleva **solo** volver, el título y algún botón (dos como máximo en celular): nada de subtítulos, etiquetas ni caminos. Dentro de un torneo o un evento propio lleva siempre su nombre y, como única excepción, las pestañas de sus secciones, que marcan la abierta (`TournamentLayout`, `EventLine`).
- Lo demás va debajo, en tarjetas (`app-panel`). Un torneo o una sede llevan primero su presentación (`PageCover`): la foto con sus datos y, en celular, etiquetas y enlaces a todo el ancho. En un jugador, uno mismo u otra persona (`PlayerCover`), la foto grande con sus números al lado y, al final, la acción. Las pestañas de una página (`.page-tabs`) van sobre el fondo, encima de lo que cambian.
- Volver, el título y los botones van en una sola línea: la flecha antes del título, sin otro icono, y a la derecha los botones (`side` de `PageLine`); en celular, uno con texto (`<span>`) queda solo con su icono.
- La franja se pinta con `border-image` hacia los lados: no uses `100vw`, que crea deslizamiento horizontal.
- Lo que avanza por pasos es un **camino** (`src/styles/step-path.css`): `RoundPath` para las rondas y `SeasonPath` para las fechas de un evento. Los colores significan lo mismo en toda la app: verde con ✓, terminado (en un evento, con la foto de quien ganó); amarillo, lo de ahora; punteado, lo que falta; gris con ✕, lo que no se jugó. Con más de cuatro rondas solo la abierta (o, en el Resumen, la que va) lleva su nombre. Cada paso es una ficha: la que se puede abrir es un botón blanco con sombra, la abierta va en azul como lo elegido en el menú, y la que falta, punteada y sin sombra.

### Cartas

En la mesa, cada persona es su comandante. Las rondas, la vista pública, el Inicio del jugador, unirse y las estadísticas usan arte y símbolos de Magic (`src/styles/cards.css`).

- `StatCard` es una persona como carta: su comandante pone el arte y los colores del marco; los logros son las habilidades, y la esquina, el número que la resume. Con `crown` es quien ganó: la figura del torneo o el último campeón. Solo una por pantalla. Sus colores son fijos en claro y oscuro. Es un marco propio: no copies el de las cartas oficiales.
- Un resultado es una carta: de pie si ganó, a medias si empató y girada si perdió (`RecentHand`, `TableBoard`). Debajo va siempre el texto; en `RecentHand`, además, el color tenue de su resultado detrás.
- Muestra el arte con `CardArt`, que pone el reverso propio (`CardBack`: el emblema de la app sobre azul) si no hay imagen. `StatCard` y `CommanderGallery` llevan el nombre del artista como parte de la carta (`useArtists`). Las cartas pequeñas van sin crédito en pantalla, por decisión del usuario (Scryfall lo pide en la misma pantalla): el crédito general está en el pie de la portada. No tiñas el arte ni le escribas encima.
- En un torneo, cada quien sale con el comandante de ese torneo. Si una carta resume varios (`OrganizerRegulars`), va el que más usó, luego el que más ganó y luego el más reciente (`rankCommanders`), y los demás asoman detrás.
- `TableSeats` es una mesa rectangular vista desde arriba, como se juega: dos personas por lado y, si son cinco, una en la punta. Las cartas van sobre el fieltro y los nombres en el borde de su lado; quien ganó lleva contorno dorado. Sobre ella están `TableBoard` (récords), `PodBoard` (una mesa con lo que se sabe de ella), `PodEntryRows` (por llenar: cada puesto lleva sus campos y tocar la carta marca a quien ganó; nadie cambia de asiento mientras se anota) y el borrador (`DraftPodCard`). Sus medidas van en `em`. En `PodBoard` el nombre va completo, aunque ocupe dos líneas, y `SeatCard` suma la foto, o la inicial si la carta está boca abajo.
- `StandingsPodium` pone corona a quien quedó de primero solo cuando ya hay ganador (`hasWinners`); la imagen para compartir también.
- En Clasificación, el organizador tiene un solo botón «⋯» (`StandingsActions`): compartirla, abrir la vista pública y agregar, cambiar o quitar la foto de los ganadores.
- El título de la franja o la pestaña ya dicen qué clasificación es: su tarjeta no lo repite. Cómo se ordena, con los desempates de ese torneo o evento, está en su «⋯» (`StandingsInfoDialog`) o, si no tiene, dentro de «¿Qué significan estos datos?» (`StandingsHelp` con `rules`), debajo de la tarjeta y en una ventana: un solo enlace de ayuda por pantalla. En `StandingsTable`, esas columnas van en el orden elegido y las que solo informan, después.
- En Amigos cada quien es la carta de su comandante más jugado (`FriendCard`). Donde solo se conoce el nombre del comandante, el arte sale de `useCommanderArt`.
- En un torneo de mesas libres la sección se llama «Mesas» (`FreeTables`): arriba, en `.round-top`, cuántas se juegan y «Armar mesa»; debajo las personas libres, o las parejas si son fijas (`.free-person`, foto, nombre y cuánto esperan), las mesas en juego con su propio reloj y «Anotar resultado», y las terminadas en una sola tarjeta con filas (`FinishedTables`). No se dice «ronda» en ninguna de sus pantallas.
- Una pareja fija se muestra siempre con sus dos fotos encimadas (`PairFaces`) y sus nombres unidos («Jocsan y Valeska», `playerNames`). En Jugadores, quien no tiene pareja es una ficha punteada que se toca (`PairsBoard`); en el borrador cada pareja es una banda sobre el fieltro (`DraftPairTable`) y, al anotar, un panel con un solo contador (`PodPairEntry`). La que descansa va debajo de las mesas, en una tarjeta punteada (`RestingPair`). Estilos en `src/styles/tournament/pairs.css`; ejemplos en `/muestrario#pairs`.
- «Mesas con cartas» (Ajustes → Preferencias, el menú de la ronda o el botón de la vista pública) cambia las mesas de Rondas y de la vista pública por listas (`PodSummary`). Se guarda en el navegador (`src/lib/appearance/tableCards.ts`); la pantalla grande siempre lleva cartas. Un cambio en las mesas tiene que servir en las dos formas. En la pantalla grande, al pasar de un grupo de mesas a otro las cartas se juntan y se reparten las siguientes; sin movimiento si el sistema pide reducirlo.
- El fondo de la app se elige en Ajustes → Preferencias (`BackgroundField`): el clásico (de entrada), liso o el paisaje de una de las 32 combinaciones de colores (`src/components/landscape/`). `landscapeShapes.ts` tiene las piezas y `landscapes.ts` las escenas, de atrás hacia adelante; los tonos, de día y de noche, están en `src/styles/landscapes.css`. Cada color aporta su tierra y ninguna pieza flota: su base queda tapada por el suelo de adelante. El arte es propio. `AppBackground` lo pinta solo en las pantallas de la app, no en la portada, el acceso, la prueba ni la vista pública. Un texto sin panel debe leerse también sobre el suelo.
- `TournamentDuel` es el Inicio del jugador: en celular va primero el número de mesa. Sobre el fieltro, la acción principal va en amarillo.
- `PublicScreen` es la vista para el televisor de la tienda: todo en `em` de un tamaño que sale de la pantalla, con colores fijos.
- Los símbolos de maná salen de `mana-font`, importando solo el SVG que se usa (`ColorPips symbols`), no la fuente completa.

## Componentes y estados

- Reutiliza `Button`, `Modal`, `LanguageSelector` y las clases compartidas, como `.app-button`, antes de crear equivalentes.
- Usa azul para navegación, selección e información breve, no para competir con la acción primaria.
- Un estado deshabilitado debe verse inactivo y conservar una explicación si la razón no es evidente.
- Las animaciones deben ser breves y opcionales; respeta `prefers-reduced-motion` y «Reducir animaciones» (`prefersReducedMotion()`).
- El movimiento de las pantallas vive en `src/lib/appearance/screenMotion.ts` y responde siempre a un toque: lo que aparece sale del punto que se tocó.

  | Momento                         | Qué se mueve                                                          | Duración                     |
  | ------------------------------- | --------------------------------------------------------------------- | ---------------------------- |
  | Tocar el menú                   | La marca azul se desliza a la opción, antes de que cargue la pantalla | 260 ms                       |
  | Cambiar de pantalla             | Se reparten hasta seis tarjetas; el menú queda quieto                 | 230 ms, 35 ms entre cada una |
  | La pantalla tarda más de 300 ms | Se barajan unas cartas (`ShuffleLoader`)                              | Hasta que llega              |
  | Pasar de una ronda a otra       | Cada jugador sale del centro de su mesa                               | 300 ms, 50 ms entre cada uno |
  | Abrir una ventana (`Modal`)     | Sale del botón que la abre                                            | 260 ms                       |
  | Ver al ganador del torneo       | Sube el podio y cae la corona, una vez por torneo en cada visita      | 1,3 s                        |

  No se anima al anotar resultados, dentro de los formularios, en el contador de vidas, al buscar o filtrar, ni al volver con Atrás. Una pantalla nueva no necesita nada: sus tarjetas se reparten solas si tienen borde y esquinas redondeadas.

- Con sesión, en computadora la cabecera (`AppTopbar`) va pegada arriba, de lado a lado, con una línea suave debajo: la marca, el menú, la acción destacada y la cuenta (`AccountMenu`). Usa la marca y las letras de la portada, pero la tarjeta flotante es solo de las páginas públicas. En celular no hay cabecera: el menú va en la barra inferior, con la cuenta como última opción.
- **El menú no cambia de una pantalla a otra**, tampoco dentro de un torneo o de un evento: solo marca dónde se está. Solo Administración, que tiene más secciones de las que caben arriba, usa un sidebar (`ConsoleSidebar`).
- Cada rol tiene una acción destacada (`accent`) en la navegación: «Unirse» para quien juega y «Crear» (menú con Torneo y Evento) para quien organiza. En la barra de celular sale en el centro como una ficha redonda verde; en la cabecera es un botón verde, al final, junto a la cuenta. «Mis sedes» va en la cabecera; en celular, en el menú de la cuenta. No la repitas en los encabezados en celular (`is-wide-only`); en una pantalla vacía sí (`is-narrow-only`). La guía del organizador se abre desde el menú de la cuenta.
- Unirse a un torneo (`JoinTicket`) es una entrada: arriba la mesa con una silla libre, a la que el jugador se acerca con cada letra del código; en medio, el código en casillas (`JoinCodeForm`, un solo campo); y tras el corte, el talón para escanear el QR.
- Invitar jugadores (`InviteModal`) es la misma entrada vista por quien organiza, sobre el paño: el código enorme, el QR en el talón y compartir como acción principal. Si no hay código se crea al abrir (salvo en un torneo finalizado); cambiarlo o revocarlo va en «···». «Ver en pantalla grande» deja solo el código y el QR, para un televisor o un celular.
- La portada enseña la app con sus propias piezas: «Reparte la mesa» y «¿Cuántos vienen hoy?» usan `TableSeats`, y «Una mesa, dos lados», `StatCard`. Si cambia la mesa o la carta, revisa también la portada. Los comandantes de ejemplo están en `src/lib/decks/sampleCommanders.ts` y su arte se carga al acercarse. Una pregunta o un punto nuevo se agrega también en `scripts/paginas-publicas.ts`, que escribe el texto para buscadores.
- El Resumen de un torneo (`OverviewBoard`) y el de un evento tienen la misma estructura: lo que toca ahora con su botón (o quién ganó), el camino, «Sobre el…» y, a su lado, quién va ganando (`Leaders`). En celular, quién va ganando sube antes de los datos. Nada de cifras sueltas en cajitas: van en una línea de texto.
- La página de un evento abre con lo que importa ahora (`EventMoment`: jornada abierta, próxima fecha, pausa o ganador), con un solo botón principal en verde. Siguen el camino de fechas (`SeasonPath`) y «Sobre el evento», con el cartel, cuándo se juega y cómo es cada torneo (`EventCover`). Cada dato se dice una vez, y el estado o la visibilidad solo si no son los normales (en pausa, terminado, privado). La clasificación muestra una tabla a la vez, con un selector (`.tab-switch`). Una fecha jugada se abre tocando su fila. Las acciones que no compiten con la principal van en `ActionMenu` («⋯»). En filas, tarjetas y tablas (sedes, jugadores, administración) ese botón lleva `app-button--quiet`; el menú se dibuja en un portal, así no lo recorta el scroll de la lista, y en `.admin-table` la columna de acciones (`.is-end`) queda fija a la derecha.
- Volver es siempre `BackLink` (`src/components/layout/BackLink.tsx`), en celular y en computadora:
  - Va arriba a la izquierda de la página, antes del título (en su misma línea si hay franja) y fuera de tarjetas y portadas; nunca en la cabecera ni como botón grande.
  - La flecha va en un círculo con borde. Justo antes de una `PageLine` es solo el círculo, en la línea del título; en Iniciar sesión, Crear cuenta y Acerca de, que no llevan franja, sale también el nombre del lugar.
  - Lleva solo el nombre del lugar («Mis torneos»); «Volver a…» queda en su nombre accesible.
  - Lleva a un lugar fijo, no a la página anterior del navegador.
  - Una página que se abrió en otra pestaña lleva en su lugar `CloseTabButton` («Cerrar pestaña»). El contador ocupa toda la pantalla y tiene volver dentro de su menú.
- Dentro de un torneo o de un evento propio, las secciones son pestañas (`SectionTabs`) en la franja de su nombre: cinco como máximo, para que en celular quepan sin deslizar, desde 320 px. Ahí el nombre se va al bajar y las pestañas se quedan arriba. Por eso las estadísticas de un torneo son una pestaña de su Clasificación (`StandingsPage`, `?view=statistics`). Su vista pública se abre en otra pestaña, sin menú y con «Cerrar pestaña», igual que la de un torneo. Pausar, finalizar y eliminar un evento están en sus Ajustes, no en un menú.
- El Inicio del organizador (`OrganizerHome`) sigue el mismo orden: arriba lo que toca ahora (torneos activos o la próxima fecha), debajo la semana de sus eventos y el último resultado. Sin gráficos ni totales: eso va en Estadísticas, en su perfil.
- Mientras llegan datos, muestra un esqueleto con la forma de lo que va a aparecer (`src/components/feedback/Skeleton.tsx`). Mientras se descarga el código de una pantalla, el router muestra `RouteLoading`, que aparece a los 300 ms.
- Los formularios usan `noValidate` y muestran el motivo de cada error debajo de su campo con `.app-field-error`, `aria-invalid` y `aria-describedby`; el foco va al primer campo con error. No dependas de los globos nativos del navegador.
- Las estadísticas del torneo y del organizador reutilizan las notas de `src/styles/battle-ledger/`: sello numerado, cifra grande en el color del récord y un glifo de `BattleGlyphs`. Hasta tres récords van en grande junto a la carta de la figura (`recordLayout`) y el resto en notas pequeñas, sin arte.

- Completar una cuenta nueva (`CompleteRolePage`, `src/styles/account-setup.css`) cabe en una pantalla de celular: apodo, rol y, al final, los documentos. El rol empieza sin elegir porque después no se puede cambiar. Las casillas de los documentos (`LegalConsentField`) se ven igual ahí, al crear la cuenta y al volver a aceptarlas.
- Muestra primero lo que casi todos necesitan. Lo que ya trae un valor razonable va plegado en «Más opciones», con un resumen de esos valores (`EventMoreOptions`); los casos raros van en el menú «⋯». Si un campo plegado tiene un error, se despliega.
- En computadora, los campos cortos y relacionados van de dos en dos (`.form-pairs`: nombre y formato, fecha y hora, teléfono y sitio web); rondas, jugadores y mesas pueden ir los tres juntos. Lo largo (dirección, descripción, enlaces) y lo que trae opciones o botones (sede, visibilidad, días, foto, reglas) va solo, a todo el ancho. En celular, siempre un campo por línea. Las opciones de un mismo campo (días, brackets, visibilidad) sí comparten fila.
- No uses `<select>`: la lista del navegador no se puede diseñar. En un formulario va `Select` (`src/components/ui/Select.tsx`), en un filtro `FilterSelect` y, si la lista es larga, `SearchSelect`.
- En una lista, «Filtros» (`FilterMenu`, `ListToolbar`) va a la derecha del buscador, que ocupa el resto de la línea, y es igual en todas: ovalado con su texto; en celular, un círculo con el ícono, con un punto si hay alguno puesto. Es un solo botón por lista: todo lo que filtra (también el lugar, en Explorar) va en la ventana que abre (en celular sube desde abajo), con las opciones a la vista y un botón que dice cuántos resultados quedan; nada de listas dentro de listas. La cantidad va en el título de cada grupo (`.section-count`) y, al buscar o filtrar, «1 de 3» debajo.
- Una tarjeta o un formulario más angosto que la página va centrado, nunca pegado a la izquierda; el título sigue en su sitio, en la franja.
- Guardar, crear y cancelar van al final del formulario; no se quedan fijos en la pantalla.
- Con dos o tres opciones, muéstralas en vez de esconderlas en una lista: `SegmentedChoice` (la forma de victoria) y, para la visibilidad, `VisibilityChoice`.
- Agregar algo desde un campo (una sede) es un botón de ícono a su derecha (`.field-with-action`), con `aria-label` y `title`.
- Un grupo de opciones de sí o no se elige con etiquetas (`RuleChip` en `HouseRulesFields`), no con una columna de interruptores. La encendida lleva una marca, no solo color.
- Un orden que se elige es una lista corta numerada con flechas y «x» (`TieBreakerField`): solo lo que se usa, y lo demás en «Agregar». Sin arrastrar, que en el celular pelea con el desplazamiento y no sirve con teclado.
- Los Ajustes de un torneo y de un evento se cambian ahí mismo y se guardan con «Guardar cambios»: sin una vista previa con lápiz. Debajo, aparte, van las acciones que terminan o eliminan.
- Crear y configurar un torneo comparten medidas con el formulario de eventos: etiquetas en `--app-text-md` a 600, campos de 16 px y títulos de sección en `--app-title-sm`.
- No escribas una explicación que repita lo que ya se ve. Una ayuda ocupa una línea; el estado normal (por ejemplo, «Activo») no lleva etiqueta, solo la excepción.

## Diseño responsive y accesible

- Diseña desde 320 px de ancho y evita depender de una vista de escritorio.
- En pantallas pequeñas, apila controles sin ocultar acciones esenciales ni forzar desplazamiento horizontal innecesario.
- Conserva foco visible, navegación por teclado, objetivos táctiles cómodos, etiquetas accesibles y contraste suficiente.
- Los iconos decorativos son `aria-hidden`; los iconos interactivos requieren nombre accesible.
- Compartir (`ShareButton`) va solo con su icono y nombre accesible, sin texto, y en verde; junto a otra acción verde («Seguir») o en una fila va sin relleno. Volver a cargar los datos es siempre `RefreshButton`: redondo, con borde y sin texto. Las pantallas que cargan al entrar (Explorar, Mis eventos, una sede) solo lo muestran si la carga falló. Ese icono no se usa para otra cosa: generar una ronda lleva `Shuffle` y cambiar un código, `KeyRound`.

## Contenido e idiomas

- Todo texto visible nuevo debe incorporarse en español e inglés en `src/i18n/es/` y `src/i18n/en/` (en el archivo del área).
- Prefiere etiquetas breves y directas, especialmente en botones y controles de torneo.
- No codifiques textos de interfaz directamente en componentes cuando exista el sistema de traducciones.

## Evitar

- Fuentes nuevas, gradientes genéricos, glassmorphism o un rediseño global sin aprobación explícita.
- Nuevos valores de color, espaciado o radios cuando un token o patrón existente resuelva el caso.
- Cambios visuales en rutas no activas o implementaciones paralelas.
