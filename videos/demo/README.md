# Video de EDH Tournaments

Demo en español de **45 segundos, 1920 × 1080, 30 fps, sin audio**, creada con [Hyperframes](https://github.com/heygen-com/hyperframes).

El MP4 se genera en `output/torneos-tcg-45s.mp4`. El código editable está en `index.html`, `video.css` y `compositions/`; las capturas reales, el logo, el patrón, GSAP y Fredoka están incluidos en `assets/`. El guion está en `SPEC.md`.

Desde la raíz del repositorio, en PowerShell:

```powershell
cd videos/demo
$env:HYPERFRAMES_BROWSER_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
npm.cmd run dev
```

Abre el enlace local que imprime Hyperframes para ver y editar el montaje. Para validar y exportar:

```powershell
npm.cmd run check
npm.cmd run render
```

Requiere Chrome y FFmpeg/FFprobe. Los comandos usan Hyperframes 0.10.58 y Node 22.22.0 en la caché de npm, sin cambiar las dependencias ni la instalación de Node de la aplicación. La primera ejecución necesita internet para descargar las herramientas; las imágenes, animaciones y fuentes del video son locales. El render usa un solo trabajador para limitar el consumo de memoria.

Para actualizar las pantallas después de cambiar la aplicación:

```powershell
npm.cmd run capture
```

La captura requiere las dependencias existentes de la aplicación. Usa `/` y un torneo de `/trial` con ocho nombres ficticios; los resultados se guardan solo en memoria y se descartan al cerrar el navegador. En el modo prueba, la clasificación muestra tres puestos y conserva el aviso real para crear una cuenta. No se modifica la aplicación ni se requiere una sesión de Supabase.

`output/` y `.hyperframes/` son archivos generados y quedan fuera de Git.
