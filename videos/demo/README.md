# Video de EDH Tournaments

Tutorial del organizador en español: **90 segundos, 1920 × 1080, 30 fps, música suave y clics, sin narración** por indicación final del usuario.

El archivo final se genera en `output/torneos-tcg-organizador-90s.mp4`. El guion aprobado está en `STORYBOARD.md`, los criterios en `SPEC.md` y la validación en `REVIEW.md`.

La app se presenta dentro de un navegador con sombra. Las entradas usan perspectiva y rebote moderados; la cámara queda recta para escribir y leer. El podio y las filas reales aparecen de forma escalonada y el cierre conserva la clasificación con un enlace grande.

## Fuentes y capturas

`index.html` monta las escenas de `compositions/`; `video.css` conserva el estilo aprobado y `tour.js` controla cámara, cursor, foco y celebración. La muestra de estilo aprobada permanece en `preview-crear/`.

`capture-organizer.mjs` usa `organizer-fixture.html` y `organizer-fixture.tsx` para montar los componentes reales de la app con la sesión ficticia del muestrario y la persistencia local. El login es una demostración aislada, no una autenticación contra Supabase. El script bloquea toda petición externa, mantiene la contraseña enmascarada y verifica jugadores, mesas, resultados y estado final. No modifica producción.

Para regenerar las capturas, con las dependencias existentes, Chrome y Node 22.19 o superior:

```powershell
node capture-organizer.mjs
node build-captures.mjs
```

Las capturas y su manifiesto quedan en `assets/organizer/`. `build-captures.mjs` agrupa los estados en composiciones HTML editables y reutiliza la escena de creación aprobada. Los recursos generados, audio, cachés y MP4 quedan fuera de Git.

## Audio y exportación

La música procede del catálogo de HeyGen y el clic de la biblioteca de HyperFrames. Ver `CREDITS.md`. Para regenerar los recursos ignorados por Git, ejecuta estos pasos desde esta carpeta. `<SKILLS>` es el directorio que contiene las skills instaladas de HyperFrames.

1. Recupera la música con el motor de `media-use`, mediante el lanzador de la skill:

   ```powershell
   node "<SKILLS>/hyperframes/scripts/plugin-cli.mjs" --cli-version 0.10.58 --script "<SKILLS>/media-use/audio/scripts/audio.mjs" --request ./audio_request.json --out ./audio_meta.json --only bgm,sfx --bgm-mode retrieve
   ```

2. Prepara la base de 90 segundos y copia el clic suave aprobado:

   ```powershell
   node prepare-audio.mjs --click "<SKILLS>/media-use/audio/assets/sfx/click-soft.mp3"
   ```

   También puedes ejecutar `prepare-audio.mjs` mediante `--script` del mismo lanzador, pasando su ruta absoluta; en ese caso localiza automáticamente el clic de la biblioteca. Requiere FFmpeg en PATH o `HYPERFRAMES_FFMPEG_PATH`.

`prepare-audio.mjs` aplica los cruces, la normalización y los fundidos documentados en `SPEC.md`; genera exactamente `assets/bgm/organizer-bed.wav` y `assets/sfx/ui-click.mp3`, que utiliza `index.html`. La exportación posterior no requiere conexión.

Usa el lanzador de la skill `hyperframes` para `check --json`, `preview --background` y `render --quality delivery --low-memory-mode --workers 1 -o output/torneos-tcg-organizador-90s.mp4`. Los scripts de esta carpeta conservan HyperFrames 0.10.58 y Node 22.22.0 para la ejecución manual.
