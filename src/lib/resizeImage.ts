/**
 * Reduce una imagen para subirla: una foto de celular pasa de varios MB a unos cientos de KB.
 * Siempre devuelve JPEG, que todos los navegadores saben generar. Falla si no se puede leer.
 */
export async function resizeImage(file: Blob, maxSide = 1280): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    // JPEG no tiene transparencia. Sin este fondo saldría negra.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82),
    );
    if (!blob) throw new Error('canvas');
    return blob;
  } finally {
    bitmap.close();
  }
}
