# Revisión de la demo

Se eligió un recorrido del producto: crear torneo, agregar jugadores, generar dos mesas, registrar resultados y mostrar el podio. Se usa la página real y el modo prueba, con los límites visibles y la identidad visual existente. No se añadió narración, música ni sonido porque se pidió solo texto y animaciones.

Primera validación: siete composiciones sin errores de sintaxis, ejecución, desbordamiento o contraste; 37 comprobaciones de contraste correctas. Se revisaron 37 fotogramas: comienzos y puntos medios de las seis escenas, cortes y lámina a 360 px. Se aumentaron los textos auxiliares a 28 px y se corrigió el encuadre inicial para llenar la ventana.

La escena con más información es el registro de resultados: las etiquetas pequeñas de la aplicación aportan contexto y el texto grande explica la acción. Para una versión tutorial más larga se dedicaría un plano completo a cada campo. No se reconstruyó ni simplificó la interfaz real.

Validación final: `hyperframes check` correcto, sin errores de lint, ejecución, encuadre o contraste; 37 de 37 comprobaciones de contraste aprobadas. Se revisaron ocho fotogramas adicionales del montaje corregido, incluido el registro de puntos y el último fotograma. Prettier y `node --check capture.mjs` correctos.

Se conserva únicamente la advertencia `film_silent`: el silencio es un requisito. La vista previa local responde HTTP 200.

Exportación comprobada con FFprobe: MP4 H.264, 1920 × 1080, 30 fps, 1350 fotogramas, 45,000 segundos y 14.368.934 bytes (13,7 MiB). El archivo contiene una única pista de video y ninguna pista de audio. Se revisaron fotogramas decodificados del MP4 y su cierre; no se evaluó sonido porque el archivo es intencionalmente mudo.
