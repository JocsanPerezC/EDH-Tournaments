import type { pointsGrid } from '@/domain/eventStandings';

type Grid = ReturnType<typeof pointsGrid>;

const WIDTH = 1080;
const MARGIN = 56;
const ROW = 72;
const TOTAL_WIDTH = 110;
const MIN_NAME_WIDTH = 300;
const MAX_COVER = 1080;
/** Límites para que se lea en un celular. */
const MAX_DATES = 12;
const MAX_ROWS = 40;

/** Colores fijos: la imagen se ve igual sin importar el tema de quien la crea. */
const COLOR = {
  background: '#14130f',
  line: '#35322a',
  text: '#fffdf7',
  muted: '#b9b3a3',
  winner: '#21b876',
  winnerText: '#111111',
};

/** Hasta 12 fechas: las primeras o, si ya se jugaron más, las 12 que acaban en la última jugada. */
export function visibleDates({ dates, rows }: Grid): Grid {
  const lastPlayed = dates.findLastIndex((date) => date.tournament);
  const start = Math.max(0, lastPlayed + 1 - MAX_DATES);
  const cut = <T>(items: T[]) => items.slice(start, start + MAX_DATES);
  return { dates: cut(dates), rows: rows.map((row) => ({ ...row, cells: cut(row.cells) })) };
}

async function loadCover(url: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  // La página ya guardó en caché la imagen sin permiso para leerla: el parámetro pide otra copia.
  image.src = /^https?:/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}share=1` : url;
  await image.decode();
  return image;
}

export type PointsImageTexts = {
  name: string;
  /** Encabezado de una fecha, por ejemplo «F1». */
  date: (number: number) => string;
  total: string;
  recentDates: (count: number) => string;
  more: (count: number) => string;
  site: string;
};

/**
 * Dibuja la imagen del evento con la tabla de puntos debajo. `coverFailed` avisa que el evento
 * tiene imagen, pero no se pudo leer.
 */
export async function drawPointsImage(
  grid: Grid,
  texts: PointsImageTexts,
  coverUrl?: string,
): Promise<{ blob: Blob; coverFailed: boolean }> {
  const { dates, rows } = visibleDates(grid);
  const people = rows.slice(0, MAX_ROWS);
  const hidden = rows.length - people.length;
  const font = (size: number, weight = 500) =>
    `${weight} ${size}px "Fredoka Variable", Fredoka, system-ui, sans-serif`;
  const [cover] = await Promise.all([
    coverUrl ? loadCover(coverUrl).catch(() => undefined) : undefined,
    // Sin esperarla, la primera imagen podría salir con otra letra.
    document.fonts?.load(font(32)).catch(() => undefined),
  ]);

  const scale = cover ? Math.min(WIDTH / cover.naturalWidth, MAX_COVER / cover.naturalHeight) : 0;
  const coverHeight = cover ? Math.round(cover.naturalHeight * scale) : 0;
  const notes = [
    ...(hidden > 0 ? [texts.more(hidden)] : []),
    ...(dates.length < grid.dates.length && dates[0].number !== grid.dates[0].number
      ? [texts.recentDates(dates.length)]
      : []),
  ];
  const titleBase = coverHeight + 88;
  const headBase = titleBase + 84;
  const firstRow = headBase + 28;
  const footerBase = firstRow + people.length * ROW + 64;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = footerBase + 44;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');

  const text = (
    value: string,
    x: number,
    y: number,
    style: string,
    color: string,
    align: CanvasTextAlign = 'left',
    maxWidth = Infinity,
  ) => {
    context.font = style;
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

  context.fillStyle = COLOR.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (cover) {
    const width = cover.naturalWidth * scale;
    context.drawImage(cover, (WIDTH - width) / 2, 0, width, coverHeight);
  }
  // Un nombre largo se achica antes de cortarse.
  context.font = font(52, 700);
  const titleWidth = context.measureText(texts.name).width;
  const titleSize = Math.max(
    34,
    Math.min(52, Math.floor((52 * (WIDTH - 2 * MARGIN)) / titleWidth)),
  );
  text(
    texts.name,
    WIDTH / 2,
    titleBase,
    font(titleSize, 700),
    COLOR.text,
    'center',
    WIDTH - 2 * MARGIN,
  );

  const right = WIDTH - MARGIN;
  const column = Math.min(84, (right - MARGIN - TOTAL_WIDTH - MIN_NAME_WIDTH) / dates.length);
  const datesLeft = right - TOTAL_WIDTH - column * dates.length;
  const center = (index: number) => datesLeft + column * (index + 0.5);
  const headSize = Math.min(28, Math.floor(column * 0.46));
  dates.forEach(({ number }, index) =>
    text(texts.date(number), center(index), headBase, font(headSize, 600), COLOR.muted, 'center'),
  );
  text(texts.total, right, headBase, font(28, 600), COLOR.muted, 'right');

  people.forEach(({ player, total, cells }, index) => {
    const top = firstRow + index * ROW;
    const base = top + ROW / 2 + 12;
    context.fillStyle = COLOR.line;
    context.fillRect(MARGIN, top, right - MARGIN, 2);
    text(player.name, MARGIN, base, font(36), COLOR.text, 'left', datesLeft - MARGIN - 16);
    cells.forEach((cell, position) => {
      if (cell === undefined) return;
      const x = center(position);
      if (cell?.won) {
        context.fillStyle = COLOR.winner;
        context.beginPath();
        context.arc(x, top + ROW / 2, Math.min(24, column / 2 - 1), 0, Math.PI * 2);
        context.fill();
      }
      const color = cell === null ? COLOR.muted : cell.won ? COLOR.winnerText : COLOR.text;
      text(
        cell ? String(cell.value) : '–',
        x,
        base,
        font(34, cell?.won ? 700 : 500),
        color,
        'center',
      );
    });
    text(String(total), right, base, font(38, 700), COLOR.text, 'right');
  });

  text(notes.join(' · '), MARGIN, footerBase, font(24), COLOR.muted);
  text(texts.site, right, footerBase, font(24), COLOR.muted, 'right');

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('canvas');
  return { blob, coverFailed: Boolean(coverUrl) && !cover };
}
