# Revisión de la muestra de estilo

Muestra visual de 16 segundos para aprobar «Crear torneo». El render final de 90 segundos sigue pendiente de esa aprobación.

## Fuente y aislamiento

Se capturaron 46 estados reales del formulario y su resumen mediante los componentes de la aplicación, con `ShowcaseAuthProvider` y `TournamentProvider` en modo local. El script comprueba que Supabase está desactivado, limita el tráfico al servidor de captura y verifica el torneo persistido localmente: Commander de sábado, una ronda, ocho jugadores y dos mesas. No hubo peticiones externas durante la captura; no se modificó producción.

## Estilo comprobado

- Marco de navegador, fondo, patrón, logo y Fredoka del proyecto.
- Entrada con rebote y perspectiva leve; cámara recta antes de la escritura y los clics.
- Zoom y foco sobre nombre, formato, configuración y botón de creación.
- Escritura mediante estados capturados, desplazamiento real de la página y confirmación antes del resumen.
- Inspección visual de nueve fotogramas: 0; 0,4; 0,7; 2,7; 6,3; 8,3; 10,8; 12,1 y 14,3 segundos. Se corrigió el comienzo para mostrar el título desde el primer fotograma.

## Validación

`hyperframes check --json`: correcto, sin errores de lint, ejecución, encuadre o contraste; 29 de 29 comprobaciones de contraste aprobadas. Informe: `.hyperframes/artifacts/checks/8b28cc43-4480-4f94-a325-9d2f346753e0.json`.

Se revisaron cuatro advertencias de organización del HTML: los clips cortos conservan estados de escritura y desplazamiento de la app y se agrupan por acción. El aviso de silencio corresponde al alcance de esta muestra visual: música, voz y clics se sincronizarán en el montaje completo. No se ha renderizado un MP4.

Prettier correcto para las fuentes, `node --check capture.mjs` y Oxlint sin errores. Vista previa persistente comprobada con `preview --status` y respuesta HTTP 200 en el puerto 3017. Se deja activa para la aprobación del estilo.
