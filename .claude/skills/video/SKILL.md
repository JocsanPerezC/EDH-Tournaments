---
name: video
description: Crea o modifica los videos promocionales verticales de EDH Tournaments (estilo TikTok, con narración, subtítulos, música y pantallas reales de la app) y sus versiones por idioma. Úsala cuando pidan un video nuevo o cambios en uno existente.
---

<!-- Skill del proyecto. La misma copia vive en .claude/skills/ (Claude Code) y .agents/skills/ (Codex): si cambias una, cambia la otra. -->

# Video

Los videos se hacen **fuera del repo**: ni fuentes, ni audios, ni MP4 van a Git. Las fuentes están en `~/Videos/edh-tournaments-fuentes/v2/`; lee primero su `LEEME.md`, que dice qué hay, cómo preparar las herramientas y qué prefiere el usuario (nombres, voz). Copia esa carpeta al directorio temporal de la sesión, trabaja ahí y al final guarda de vuelta lo que cambió. No uses la de `demo-anterior`: es otro sistema ya descartado.

## Formato

- 1080×1920 a 60 cuadros, de 25 a 40 segundos, H.264 y AAC a −14 LUFS; más una versión liviana de 720×1280 a 30 cuadros (menos de 10 MB) para el celular y la web.
- Música original a 128 BPM, generada por código. Cada escena dura pulsos enteros (de 8 en 8 casi siempre), para que los cortes caigan en el ritmo.
- Gancho en los primeros 3 segundos, «Mira esto», una idea por escena, y cierre con «gratis», logo y dirección.
- El primer cuadro ya muestra el subtítulo. Subtítulos de 2 a 4 palabras, con la palabra clave resaltada.
- En pantalla se dice «evento», no «liga» (salvo en el nombre inventado de un evento).
- Tiendas inventadas y nombres de jugadores del `LEEME.md`. Comandantes solo por su nombre, sin arte de cartas ni marcas ajenas. Si sale el mapa, deja visible el crédito de OpenStreetMap.
- Muestra solo lo que la app hace hoy: compruébalo en el código antes de escribir el guion.

## Pasos

1. **Guion.** Propón las frases y lo que se ve en cada una, y espera el visto bueno. Para cambios a un video existente, ve directo.
2. **Pantallas** (`shots.mjs`): capturas de la app en modo demo, por idioma. Al cambiar nombres, cámbialos también aquí, porque salen dentro de las pantallas.
3. **Voz.** La preferida es la grabada por el usuario; mientras no la haya, una provisional, y dilo. Clona solo la voz del propio usuario, en su equipo y si lo pidió; nunca la de otra persona. Las grabaciones no se suben a ningún servicio.
4. **Tiempos y música** (`tiempo.py`, `musica.py`): los subtítulos salen de las palabras detectadas en la voz. Si cambia la voz, se rehacen los dos y todo se reajusta.
5. **Escenas** (`scene.js`): canvas, dibujado cuadro a cuadro según el tiempo.
6. **Revisar antes de generar:** `node tt/render.mjs sheet <segundos…>` arma una hoja de cuadros. Ábrela y busca textos cortados o tapados, nombres que no se leen y escenas vacías. Corrige aquí: generar todo tarda alrededor de un minuto.
7. **Generar y unir:** `node tt/render.mjs render 20000000 prefer-hardware 23`, y luego `unir.py tt` y `unir.py web`.
8. **Comprobar el resultado:** cuadros del MP4 final, duración, y una transcripción automática de la mezcla para ver que se entiende. El agente no oye el audio: dilo y pide al usuario que juzgue cómo suena.

## Ahorrar

Si solo cambia el audio, no regeneres la imagen (`juntar.py`). Si solo cambia un texto o un nombre, no toques la voz ni la música. Corre a la vez lo que no dependa entre sí.

## Entrega

Guarda los MP4 en `~/Videos` como `edh-tournaments-<público>-<tiktok|web>-<idioma>.mp4`, sin pisar versiones anteriores, y envía la liviana si el usuario puede estar en el celular. Informa duración, qué cambió y qué debe escuchar con atención.
