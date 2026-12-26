import type { pointsGrid } from '@/domain/eventStandings';
import {
  loadShareFont,
  loadShareImage,
  SHARE_COLOR as COLOR,
  SHARE_MARGIN as MARGIN,
  SHARE_WIDTH as WIDTH,
  shareCanvas,
} from '@/lib/shareCanvas';

type Grid = ReturnType<typeof pointsGrid>;

const ROW = 72;
const TOTAL_WIDTH = 110;
const MIN_NAME_WIDTH = 300;
const MAX_COVER = 1080;
/** Límites para que se lea en un celular. */
const MAX_DATES = 12;
const MAX_ROWS = 40;

/** Hasta 12 fechas: las primeras o, si ya se jugaron más, las 12 que acaban en la última jugada. */
export function visibleDates({ dates, rows }: Grid): Grid {
  const lastPlayed = dates.findLastIndex((date) => date.tournament);
  const start = Math.max(0, lastPlayed + 1 - MAX_DATES);
  const cut = <T>(items: T[]) => items.slice(start, start + MAX_DATES);
  return { dates: cut(dates), rows: rows.map((row) => ({ ...row, cells: cut(row.cells) })) };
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
  const [cover] = await Promise.all([
    coverUrl ? loadShareImage(coverUrl).catch(() => undefined) : undefined,
    loadShareFont(),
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

  const { context, text, title, toPng } = shareCanvas(footerBase + 44);
  if (cover) {
    const width = cover.naturalWidth * scale;
    context.drawImage(cover, (WIDTH - width) / 2, 0, width, coverHeight);
  }
  title(texts.name, titleBase);

  const right = WIDTH - MARGIN;
  const column = Math.min(84, (right - MARGIN - TOTAL_WIDTH - MIN_NAME_WIDTH) / dates.length);
  const datesLeft = right - TOTAL_WIDTH - column * dates.length;
  const center = (index: number) => datesLeft + column * (index + 0.5);
  const headSize = Math.min(28, Math.floor(column * 0.46));
  dates.forEach(({ number }, index) =>
    text(texts.date(number), center(index), headBase, {
      size: headSize,
      weight: 600,
      color: COLOR.muted,
      align: 'center',
    }),
  );
  text(texts.total, right, headBase, { size: 28, weight: 600, color: COLOR.muted, align: 'right' });

  people.forEach(({ player, total, cells }, index) => {
    const top = firstRow + index * ROW;
    const base = top + ROW / 2 + 12;
    context.fillStyle = COLOR.line;
    context.fillRect(MARGIN, top, right - MARGIN, 2);
    text(player.name, MARGIN, base, {
      size: 36,
      color: COLOR.text,
      maxWidth: datesLeft - MARGIN - 16,
    });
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
      text(cell ? String(cell.value) : '–', x, base, {
        size: 34,
        weight: cell?.won ? 700 : 500,
        color,
        align: 'center',
      });
    });
    text(String(total), right, base, { size: 38, weight: 700, color: COLOR.text, align: 'right' });
  });

  text(notes.join(' · '), MARGIN, footerBase, { size: 24, color: COLOR.muted });
  text(texts.site, right, footerBase, { size: 24, color: COLOR.muted, align: 'right' });

  return { blob: await toPng(), coverFailed: Boolean(coverUrl) && !cover };
}
