/** Piezas comunes de las imágenes para compartir (puntos de un evento, clasificación de un torneo). */
export const SHARE_WIDTH = 1080;
export const SHARE_MARGIN = 56;

/** Colores fijos: la imagen se ve igual sin importar el tema de quien la crea. */
export const SHARE_COLOR = {
  background: '#14130f',
  card: '#23211b',
  line: '#35322a',
  text: '#fffdf7',
  muted: '#b9b3a3',
  winner: '#21b876',
  winnerText: '#111111',
};

export const shareFont = (size: number, weight = 500) =>
  `${weight} ${size}px "Fredoka Variable", Fredoka, system-ui, sans-serif`;

/** Sin esperarla, la primera imagen podría salir con otra letra. */
export const loadShareFont = () => document.fonts?.load(shareFont(32)).catch(() => undefined);

export async function loadShareImage(url: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  // La página ya guardó en caché la imagen sin permiso para leerla: el parámetro pide otra copia.
  image.src = /^https?:/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}share=1` : url;
  await image.decode();
  return image;
}

/** Portada completa, a todo el ancho o centrada si es muy alta. Sin imagen no ocupa nada. */
export function shareCover(image: HTMLImageElement | undefined, maxHeight: number) {
  const scale = image
    ? Math.min(SHARE_WIDTH / image.naturalWidth, maxHeight / image.naturalHeight)
    : 0;
  const height = image ? Math.round(image.naturalHeight * scale) : 0;
  return {
    height,
    draw(context: CanvasRenderingContext2D) {
      if (!image) return;
      const width = image.naturalWidth * scale;
      context.drawImage(image, (SHARE_WIDTH - width) / 2, 0, width, height);
    },
  };
}

type TextOptions = { size: number; weight?: number; color: string } & {
  align?: CanvasTextAlign;
  maxWidth?: number;
  /** Un texto más ancho que `maxWidth` se achica hasta este tamaño y luego se corta con «…». */
  minSize?: number;
};

/** Lienzo con el fondo puesto, un atajo para escribir y la conversión a PNG. */
export function shareCanvas(height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_WIDTH;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');
  context.fillStyle = SHARE_COLOR.background;
  context.fillRect(0, 0, SHARE_WIDTH, height);

  const text = (
    value: string,
    x: number,
    y: number,
    { size, weight, color, align = 'left', maxWidth = Infinity, minSize = size }: TextOptions,
  ) => {
    context.font = shareFont(size, weight);
    const fitted = Math.floor((size * maxWidth) / context.measureText(value).width);
    if (fitted < size) context.font = shareFont(Math.max(minSize, fitted), weight);
    context.fillStyle = color;
    context.textAlign = align;
    let shown = value;
    if (context.measureText(shown).width > maxWidth) {
      const letters = [...value];
      while (letters.length && context.measureText(letters.join('') + '…').width > maxWidth)
        letters.pop();
      shown = letters.join('').trimEnd() + '…';
    }
    context.fillText(shown, x, y);
  };

  const title = (value: string, y: number) =>
    text(value, SHARE_WIDTH / 2, y, {
      size: 52,
      minSize: 34,
      weight: 700,
      color: SHARE_COLOR.text,
      align: 'center',
      maxWidth: SHARE_WIDTH - 2 * SHARE_MARGIN,
    });

  const toPng = async () => {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('canvas');
    return blob;
  };

  return { context, text, title, toPng };
}
