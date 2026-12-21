# Revisión del video del organizador

Guion, storyboard y estilo aprobados. La indicación final del usuario elimina la narración; se mantienen música suave y clics.

## Recorrido y diseño

Se muestra un torneo de una ronda: login de demostración, creación, ocho jugadores, dos mesas, resultados, cierre y clasificación real. Se conservan los puestos compartidos calculados por la app.

Fredoka, logo, patrón y colores del proyecto; marco de navegador con sombra. Perspectiva y rebote solo en entradas y transiciones, con pantalla recta al escribir y leer. Foco y cursor sobre controles reales. Podio y filas escalonados, celebración de 16 partículas en los márgenes y cierre con clasificación y enlace de 70 px.

## Aislamiento

103 estados capturados desde los componentes reales, con el proveedor de sesión del muestrario y persistencia local. No se crea una cuenta ni se autentica contra Supabase. Contraseña siempre enmascarada, perfil temporal de Chrome y red limitada al servidor local. El script verifica ocho participantes, dos mesas completas, ronda completada y torneo finalizado. No hubo peticiones externas ni cambios en producción.

## Validación antes del render

HyperFrames 0.10.58 con Node 22.22.0 y Chrome local: check correcto, sin errores de lint, ejecución, encuadre o audio; las 30 comprobaciones de contraste pasaron. Informe: .hyperframes/artifacts/checks/79f9cb30-9f0a-48b0-bea6-dea1bc078b2b.json.

Nueve advertencias sobre la extensión del HTML y cantidad de clips: los estados de captura y los clics se mantienen editables y agrupados por función. Las pausas de mesas y clasificación son deliberadas. La dirección pequeña del marco es contexto; el enlace final es grande.

Se inspeccionaron 64 fotogramas: 16 momentos de escena, 35 alrededor de siete transiciones, ocho del podio y cinco de la entrada de creación y el cierre. Revisadas las láminas de escenas, transiciones y lectura a 360 px. Se corrigió la entrada de creación para conservar la pantalla visible y señalar el control real del panel.

Prettier, Oxlint, sintaxis de scripts y diff correctos. Vista previa persistente comprobada con HTTP 200 en http://localhost:3002/#project/demo.

La escena más densa es registrar resultados: se dedica un plano a ganador, puntos y guardado de cada mesa. Los metadatos pequeños aportan contexto; los controles activos y los rótulos guían la lectura. Una versión más larga permitiría detenerse en cada participante.

## Audio

Música del catálogo de HeyGen, extendida con cruces de 1,2 segundos hasta 90 segundos, base a −24 LUFS y fundidos de entrada y salida. Veintitrés clics suaves sincronizados. Sin narración, según la última indicación del usuario. Procedencia en CREDITS.md.

## Exportación comprobada

MP4 final: output/torneos-tcg-organizador-90s.mp4, 20.898.762 bytes. FFprobe confirma H.264, 1920 × 1080, 30 fps, 2700 fotogramas y duración exacta de 90,000 segundos; audio AAC estéreo de 48 kHz.

Se revisaron ocho fotogramas decodificados del MP4, correspondientes a intro, login, creación, jugadores, mesas, resultados, clasificación y cierre. Coinciden con el montaje revisado.

HyperFrames audio confirma 90 segundos de sonido, −24,1 LUFS integrados, pico real de −9,8 dB y cero muestras con clipping. Sonido presente desde 0,302 hasta 89,947 segundos, con fundidos y clics en los momentos previstos. Las pausas detectadas son breves silencios del arreglo musical. El audio se midió técnicamente, sin escucharlo.
