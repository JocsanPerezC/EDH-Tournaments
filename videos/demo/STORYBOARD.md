# Guion y storyboard: recorrido del organizador

Estado: guion y storyboard aprobados con los ajustes de estilo indicados abajo. Estilo de «Crear torneo» aprobado; montaje final de 90 segundos. Indicación posterior del usuario: sin narración, con música y clics.

## Formato e identidad

- Duración total: **90 segundos**, incluidas las transiciones; 1920 × 1080, 16:9, 30 fps.
- Idioma: español en la aplicación, títulos y guías de acción.
- Marca visible: **EDH Tournaments**, con el logo original de `public/edh-tournaments-icon.svg`.
- Tipografía: Fredoka del repositorio. Fondo crema, patrón original, botones verdes, navegación azul y sombras desplazadas según `docs/design-system.md`.
- La aplicación ocupa la mayor parte del encuadre. Los números y títulos de escena son rótulos del video, separados de los controles de la página.
- Usar capturas o grabaciones nuevas de las rutas y componentes reales del organizador. No reconstruir formularios, alterar etiquetas ni añadir controles para el video.

## Datos de demostración

### Ajustes de estilo aprobados

- App dentro de un marco de navegador con sombra, sobre el fondo original.
- Entradas con rebote suave, desplazamientos de cámara y perspectiva 3D leve. Pantalla recta y estable durante la lectura y la escritura.
- Oscurecimiento ligero del resto de la pantalla para destacar cada campo o botón activo.
- Escritura acelerada de los ocho nombres: la escena de jugadores pasa de 13 a 9 segundos; la clasificación gana esos cuatro segundos y pasa de 9 a 13.
- Podio y posiciones revelados por etapas, respetando los resultados reales, con una celebración breve y discreta alrededor del contenido.
- Cierre: «Menos gestión. Más partidas.», con el enlace grande y visible durante los cuatro segundos finales.
- La vista previa de 16 segundos en `preview-crear/` fue aprobada. El montaje completo conserva música y clics; la narración se elimina por indicación posterior del usuario.

### Ejemplo del torneo

- Cuenta ficticia de organizador; correo visible: `organizador@example.com`.
- Contraseña siempre enmascarada; no mostrar caracteres, credenciales reales ni usar el control para revelar la contraseña. El plano empieza con el campo ya enmascarado y el cursor escribe únicamente el correo.
- Torneo: **Commander de sábado**.
- Juego o formato: **Commander**.
- Configuración: **1 ronda, 8 jugadores, máximo 2 mesas**. Una sola ronda permite mostrar el cierre completo dentro del tiempo disponible.
- Reglas opcionales desactivadas: registrar únicamente resultado y puntos, tal como permite el formulario real.
- Jugadores ficticios: **Ana Vega, Bruno Mora, Carla Solís, Diego Rojas, Elena Ruiz, Felipe León, Gabriela Soto y Hugo Castro**.
- Conservar los emparejamientos que genere la aplicación. Para ilustrar el formulario, seleccionar un ganador y escribir 5 puntos en cada mesa; los demás conservan 0 y derrota. Los puntos se introducen manualmente: seleccionar al ganador no los asigna.
- La clasificación y los desempates deben provenir de la lógica real. Si hay puestos compartidos, mostrarlos como los presenta la aplicación; no inventar un podio con posiciones distintas.
- Capturar en un entorno aislado con datos ficticios, sin exponer ni modificar información de producción. La captura anterior de `/trial` no demuestra el login ni la gestión desde una cuenta de organizador.

## Storyboard

Los tiempos corresponden al video final. Cada paso numerado constituye una escena; la introducción y el cierre son planos adicionales breves. Las pausas restantes de cada escena permiten leer y observar los cambios.

| Tiempo      | Título en pantalla               | Interfaz y acción del cursor                                                                                                                                                                                                                                                       | Encuadre y movimiento                                                                                                                                                                                                               | Referencia de guion (sin locución)                                                                                                                                                           |
| ----------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00:00–00:04 | **EDH Tournaments**              | Logo original y entrada breve de la página real.                                                                                                                                                                                                                                   | Entrada con rebote suave, desplazamiento de cámara y perspectiva leve; aterrizar antes de leer.                                                                                                                                     | «EDH Tournaments. Organiza tu próxima partida».                                                                                                                                              |
| 00:04–00:12 | **1. Inicia sesión**             | `/login`. Cursor al correo, escritura de `organizador@example.com` y clic en **Iniciar sesión**. Contraseña enmascarada durante todo el plano. Mostrar la llegada al panel del organizador. No añadir un selector de rol al login.                                                 | Contexto del formulario, zoom al correo y al botón; regreso breve para reconocer el panel.                                                                                                                                          | «Inicia sesión con tu cuenta de organizador para abrir tu panel».                                                                                                                            |
| 00:12–00:28 | **2. Crea el torneo**            | Desde el panel, clic en **Nuevo torneo**. Escribir el nombre; mostrar Commander, cambiar rondas a 1 y jugadores a 8, y comprobar que el máximo queda en 2 mesas. Desplazarse hasta **Crear torneo**, hacer clic y mostrar **Torneo creado.** y el resumen.                         | Seguir los campos en orden, con desplazamiento real de la página. Mantener legibles nombre, configuración y confirmación.                                                                                                           | «Crea Commander de sábado. Elige Commander, una ronda, ocho jugadores y dos mesas. Revisa los datos y confirma».                                                                             |
| 00:28–00:37 | **3. Añade jugadores**           | Pestaña **Jugadores** → **Agregar jugadores**. Abrir el modal real, escribir los ocho nombres, uno por línea, y confirmar con **Agregar jugadores**. Mostrar el aviso y la lista resultante.                                                                                       | Escritura rápida de nombres; acercamiento al área de texto y plano abierto para comprobar los ocho participantes.                                                                                                                   | «En Jugadores, agrega los ocho nombres, uno por línea. Confirma y revisa que todos estén inscritos».                                                                                         |
| 00:37–00:48 | **4. Genera la ronda**           | Pestaña **Rondas** → **Generar siguiente ronda**. Mostrar las dos mesas reales con sus cuatro participantes; después, clic en **Iniciar ronda** y mostrar el estado activo.                                                                                                        | Comenzar en el botón, abrir el plano hacia ambas mesas y volver al control de inicio. Sostener las mesas al menos dos segundos.                                                                                                     | «Genera la ronda, revisa las dos mesas y pulsa Iniciar ronda cuando todo esté listo».                                                                                                        |
| 00:48–01:13 | **5. Registra resultados**       | En la primera mesa, **¿Quién ganó la mesa?** → elegir jugador → escribir puntos → **Guardar mesa** y esperar confirmación. Repetir en la segunda mesa. Con ambas guardadas, **Terminar ronda** y confirmar en el modal. Ir a **Configuración** → **Finalizar torneo** y confirmar. | Acercamiento a ganador, puntos y guardado. Mostrar completa la primera operación y repetir la segunda con el mismo ritmo. Cambiar de zona solo tras ver la confirmación. El cierre del torneo se muestra como parte de esta escena. | «En cada mesa, selecciona quién ganó e introduce los puntos. Guarda y espera la confirmación. Cuando todas estén completas, termina la ronda. Después, finaliza el torneo en Configuración». |
| 01:13–01:26 | **6. Revisa la clasificación**   | Clic en **Clasificación**. Mostrar el podio y la tabla reales, con nombres, puntos y puestos calculados a partir de las dos mesas guardadas.                                                                                                                                       | Revelado escalonado del podio y las posiciones, con una celebración discreta; acercamiento a puntos y regreso al contexto. Mantener la clasificación visible hasta el cierre.                                                       | «Abre Clasificación para ver los puntos y las posiciones calculadas con los resultados que acabas de guardar».                                                                               |
| 01:26–01:30 | **Menos gestión. Más partidas.** | Conservar la clasificación final como fondo visible. Añadir logo y **edh-tournaments.vercel.app**, fuera de los datos de la tabla.                                                                                                                                                 | Reencuadre suave que deja espacio al enlace; sostener el último plano, con enlace grande y legible; sin fundir a negro antes del final.                                                                                             | «Menos gestión. Más partidas. EDH Tournaments».                                                                                                                                              |

## Desglose del paso 5

Este paso necesita más tiempo porque se distinguen guardar una mesa, terminar una ronda y finalizar un torneo:

| Tiempo      | Acción                                                              |
| ----------- | ------------------------------------------------------------------- |
| 00:48–00:56 | Primera mesa: ganador, escritura de puntos, guardar y confirmación. |
| 00:56–01:03 | Segunda mesa: ganador, escritura de puntos, guardar y confirmación. |
| 01:03–01:07 | Terminar ronda y confirmar el modal real.                           |
| 01:07–01:13 | Configuración, finalizar torneo y confirmar.                        |

## Animación y sonido propuestos

- Cursor visible sobre las capturas reales, con movimiento GSAP hacia cada objetivo; pausa breve antes de hacer clic y pulso discreto al pulsar. La escritura debe mostrar estados reales sucesivos del campo, no texto flotante que simule un control nuevo.
- Zoom aproximado de 1 a 1,35 según la legibilidad. Seguir el campo activo sin recortar el botón ni la confirmación; volver al contexto al completar una acción.
- Transiciones GSAP de aproximadamente 0,4–0,6 segundos, incluidas en la duración de las escenas, con aceleración suave. Movimiento y cambio de sombra moderados para dar profundidad; usar perspectiva 3D leve solo en entradas y transiciones, con la pantalla recta y estable al leer o escribir.
- Música instrumental suave, sin voz, durante todo el video; entrada gradual y salida en los últimos dos segundos. Mantenerla baja bajo la narración.
- Sin narración por indicación final del usuario; los títulos numerados y las guías breves explican las acciones.
- Efecto de clic corto en cada pulsación, alineado con el cursor. Tecleo tenue durante los campos de texto; no aplicar sonidos a una acción que no se ve.
- Guías de acción en español, fuera del formulario, los botones y la clasificación.

## Correspondencia comprobada con el repositorio

| Acción                                                                          | Fuente real                                                                  |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Login con correo y contraseña; botón Iniciar sesión                             | `src/features/auth/AuthPage.tsx`, `src/i18n/es/auth.ts`                      |
| Nombre, formato, rondas, jugadores, mesas y confirmación de creación            | `src/features/tournaments/NewTournament.tsx`                                 |
| Alta de varios jugadores, un nombre por línea                                   | `src/features/tournaments/Players.tsx`                                       |
| Generar siguiente ronda, mesas en borrador, iniciar y terminar con confirmación | `src/features/tournaments/Rounds.tsx`                                        |
| Elegir ganador, introducir puntos manualmente y guardar una mesa                | `src/components/tournament/PodCard.tsx`                                      |
| Finalizar torneo desde Configuración con confirmación                           | `src/features/tournaments/Settings.tsx`                                      |
| Podio y tabla con cálculo de posiciones y empates                               | `src/features/tournaments/components/Standings.tsx`, `src/domain/scoring.ts` |
| Colores, tipografía, bordes y sombras                                           | `docs/design-system.md`, `src/styles/base.css`                               |
| Dirección del cierre                                                            | URL canónica en `index.html`                                                 |

## Estado final

1. Guion y storyboard aprobados. Estilo visual aprobado.
2. Skill `/hyperframes` localizada y leída en la instalación local de la CLI. Versión de ejecución comprobada: 0.10.58, con Node 22.22.0.
3. Recorrido real capturado en un entorno aislado y montaje final exportado con música y clics, sin narración. Validación y medición en `REVIEW.md`.

Validación final: recorrido contrastado con la interfaz real, montaje de 90 segundos y exportación comprobada. Los archivos de la aplicación permanecen sin cambios.
