# Vista previa de «Crear torneo»

Muestra visual de **16 segundos**, 1920 × 1080 y 30 fps, para aprobar el estilo antes de producir el video completo de 90 segundos.

El marco de navegador, el cursor, el zoom y el foco están fuera de los controles reales. El formulario, sus estados de escritura, las cifras automáticas, el mensaje de éxito y el resumen son capturas de los componentes del repositorio. Los ajustes de movimiento parten de los componentes Registry `browser-device-stage`, `cursor-zoom-follow` y `yt-feather-highlight`.

## Capturas aisladas

Ejecuta `node capture.mjs` con Node 22.19 o superior y Chrome instalado. El script prepara los recursos locales en `assets/`, ejecuta Vite con las variables públicas de Supabase vacías y monta `AppRouter` y `TournamentProvider` reales con la sesión ficticia `ShowcaseAuthProvider`. Además, bloquea en Chrome toda petición ajena al servidor local y usa un perfil temporal.

La creación se verifica contra el estado local: Commander de sábado, una ronda, ocho jugadores y dos mesas. `assets/capture.json` conserva los tiempos, las coordenadas de los controles y el resultado del aislamiento. Las capturas y cachés son regenerables y están excluidas de Git.

## Revisión

Abre esta carpeta con HyperFrames usando el lanzador de la skill cargada y `preview --background`. La muestra permite revisar perspectiva, asentamiento, escritura, foco y confirmación. El audio se sincronizará al producir el montaje completo después de aprobar el estilo. No se ha exportado el video final.
