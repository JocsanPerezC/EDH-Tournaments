import { playerNames } from '@/components/tournament/playerNames';
import { standingPlayers } from '@/domain/pairs';
import type { Standing } from '@/domain/types';
import {
  loadShareFont,
  loadShareImage,
  SHARE_COLOR as COLOR,
  SHARE_MARGIN as MARGIN,
  SHARE_WIDTH as WIDTH,
  shareCanvas,
  shareCover,
} from '@/lib/shareCanvas';
import { nameInitial } from '@/lib/utils';

/** Jugadores que se leen bien en un celular; el resto se resume en «y N más». */
const MAX_PLAYERS = 16;
/** Menos que en los eventos: el podio debe verse sin bajar mucho. */
const MAX_COVER = 720;
const ROW = 68;
const GAP = 24;
const CARD_WIDTH = (WIDTH - 2 * MARGIN - 2 * GAP) / 3;
const PODIUM_TOP = 196;
const PODIUM_BOTTOM = 670;
const ART = 170;
const AVATAR = 62;
/** Cuánto baja cada tarjeta del podio: el primero queda más alto. */
const DROP = [0, 40, 40];
/** Columna de cada tarjeta: segundo, primero y tercero. */
const COLUMN = [1, 0, 2];
/** La misma corona de `BattleGlyphs`, en su cuadro de 72 × 42. */
const CROWN = 'M8 8 22 22 36 5l14 17L64 8l-5 27H13L8 8Z M14 39h44';
const MEDALS = [COLOR.winner, '#f0c35a', '#d8d3c4', '#cd8544'];

export type StandingsImageTexts = {
  name: string;
  /** «Clasificación final» o «Ronda 3 de 5». */
  status: string;
  points: (count: number) => string;
  more: (count: number) => string;
  /** Ya hay ganador: el primer puesto lleva corona. */
  crowned: boolean;
  /** Enlace del torneo si es público; si no, solo el nombre de la app. */
  site: string;
};

/** Reparte la clasificación entre el podio, la lista y cuántos quedan fuera. */
export function standingsLayout(rows: Standing[]) {
  return {
    podium: rows.slice(0, 3),
    list: rows.slice(3, MAX_PLAYERS),
    hidden: Math.max(0, rows.length - MAX_PLAYERS),
  };
}

/** Una pareja no lleva comandante: su línea es para el segundo nombre. */
const deckName = ({ player: { deck }, partner }: Standing) =>
  partner ? undefined : (deck?.commander ?? deck?.name);

/** Si una foto no carga, la imagen sale igual sin ella. */
const load = (url?: string) => (url ? loadShareImage(url).catch(() => undefined) : undefined);

/**
 * Dibuja la clasificación: la foto del torneo si tiene, el podio con foto, puntos y comandante, y
 * debajo el resto de la lista. `coverFailed` avisa que la foto del torneo no se pudo leer.
 */
export async function drawStandingsImage(
  rows: Standing[],
  texts: StandingsImageTexts,
  coverUrl?: string,
): Promise<{ blob: Blob; coverFailed: boolean }> {
  const { podium, list, hidden } = standingsLayout(rows);
  const [pictures, coverImage] = await Promise.all([
    Promise.all(
      podium.map(async (row) => {
        const players = standingPlayers(row);
        const [avatars, arts] = await Promise.all([
          Promise.all(players.map((player) => load(player.avatarUrl))),
          Promise.all(players.map((player) => load(player.deck?.commanderImage))),
        ]);
        return { avatars, arts: arts.filter((art) => art !== undefined) };
      }),
    ),
    load(coverUrl),
    loadShareFont(),
  ]);

  const listTop = PODIUM_BOTTOM + 36;
  const footer = listTop + list.length * ROW + 56;
  const cover = shareCover(coverImage, MAX_COVER);
  const { context, text, title, toPng } = shareCanvas(cover.height + footer + 44);
  cover.draw(context);
  context.translate(0, cover.height);
  const right = WIDTH - MARGIN;

  /** Llena una zona ya recortada con la foto, centrada y sin deformarla. */
  const fill = (image: HTMLImageElement, x: number, y: number, width: number, height: number) => {
    // Algunos SVG no dicen su tamaño: se toman como cuadrados.
    const ratio =
      image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1;
    const drawnWidth = Math.max(width, height * ratio);
    const drawnHeight = drawnWidth / ratio;
    context.drawImage(
      image,
      x + (width - drawnWidth) / 2,
      y + (height - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
    );
  };

  title(texts.name, 96);
  text(texts.status, WIDTH / 2, 148, { size: 32, color: COLOR.muted, align: 'center' });

  podium.forEach((row, index) => {
    const x = MARGIN + COLUMN[index] * (CARD_WIDTH + GAP);
    const top = PODIUM_TOP + DROP[index];
    const center = x + CARD_WIDTH / 2;
    const medal = MEDALS[row.rank] ?? COLOR.muted;
    const { avatars, arts } = pictures[index];
    const players = standingPlayers(row);
    // Las dos fotos de una pareja van más pequeñas, una sobre la otra.
    const radius = players.length > 1 ? AVATAR * 0.8 : AVATAR;
    const spread = players.length > 1 ? radius * 0.75 : 0;
    const inside = { align: 'center' as const, maxWidth: CARD_WIDTH - 32 };

    const outline = () => {
      context.beginPath();
      context.roundRect(x, top, CARD_WIDTH, PODIUM_BOTTOM - top, [36, 18, 36, 18]);
    };
    context.save();
    outline();
    context.fillStyle = COLOR.card;
    context.fill();
    context.clip();
    if (arts.length)
      arts.forEach((art, position) => {
        const width = CARD_WIDTH / arts.length;
        context.save();
        context.beginPath();
        context.rect(x + position * width, top, width, ART);
        context.clip();
        fill(art, x + position * width, top, width, ART);
        context.restore();
      });
    else {
      context.fillStyle = COLOR.line;
      context.fillRect(x, top, CARD_WIDTH, ART);
    }
    context.restore();
    outline();
    context.lineWidth = 5;
    context.strokeStyle = medal;
    context.stroke();

    const avatarY = top + ART;
    players.forEach((player, position) => {
      const avatar = avatars[position];
      const at = center + (position ? spread : -spread);
      context.save();
      context.beginPath();
      context.arc(at, avatarY, radius, 0, Math.PI * 2);
      context.fillStyle = COLOR.background;
      context.fill();
      context.clip();
      if (avatar) fill(avatar, at - radius, avatarY - radius, radius * 2, radius * 2);
      context.restore();
      context.lineWidth = 6;
      context.strokeStyle = medal;
      context.stroke();
      if (!avatar)
        text(nameInitial(player.name), at, avatarY + radius * 0.35, {
          size: radius,
          weight: 600,
          color: COLOR.text,
          align: 'center',
        });
    });

    if (texts.crowned && row.rank === 1) {
      const crown = new Path2D(CROWN);
      context.save();
      context.translate(center, avatarY - AVATAR - 18);
      context.rotate((-7 * Math.PI) / 180);
      context.scale(1.7, 1.7);
      context.translate(-36, -21);
      context.lineJoin = 'round';
      context.lineWidth = 2.8;
      context.strokeStyle = COLOR.winnerText;
      context.fillStyle = medal;
      context.fill(crown);
      context.stroke(crown);
      context.restore();
    }

    context.fillStyle = medal;
    context.beginPath();
    const rankX = center + spread + radius - 8;
    context.arc(rankX, avatarY + radius - 16, 26, 0, Math.PI * 2);
    context.fill();
    text(String(row.rank), rankX, avatarY + radius - 5, {
      size: 32,
      weight: 700,
      color: COLOR.winnerText,
      align: 'center',
    });

    // «Jocsan» y, debajo, «y Valeska».
    const names = playerNames(players);
    const [first] = players;
    const lines =
      players.length > 1 ? [first.name, names.slice(first.name.length).trim()] : [names];
    lines.forEach((line, position) =>
      text(line, center, avatarY + (players.length > 1 ? 104 : 112) + position * 42, {
        ...inside,
        size: 36,
        minSize: 26,
        weight: 600,
        color: COLOR.text,
      }),
    );
    const deck = deckName(row);
    if (deck) text(deck, center, avatarY + 148, { ...inside, size: 24, color: COLOR.muted });
    text(texts.points(row.points), center, PODIUM_BOTTOM - 32, {
      ...inside,
      size: 44,
      weight: 700,
      color: COLOR.text,
    });
  });

  list.forEach((row, index) => {
    const top = listTop + index * ROW;
    const base = top + ROW / 2 + 12;
    if (index) {
      context.fillStyle = COLOR.line;
      context.fillRect(MARGIN, top, right - MARGIN, 2);
    }
    const deck = deckName(row);
    const nameWidth = deck ? 400 : 740;
    text(String(row.rank), MARGIN + 44, base, {
      size: 32,
      weight: 600,
      color: COLOR.muted,
      align: 'right',
    });
    text(playerNames(standingPlayers(row)), MARGIN + 76, base, {
      size: 36,
      minSize: 28,
      color: COLOR.text,
      maxWidth: nameWidth,
    });
    if (deck)
      text(deck, right - 110, base, {
        size: 26,
        color: COLOR.muted,
        align: 'right',
        maxWidth: right - 110 - (MARGIN + 76 + nameWidth) - 24,
      });
    text(String(row.points), right, base, {
      size: 38,
      weight: 700,
      color: COLOR.text,
      align: 'right',
    });
  });

  if (hidden) text(texts.more(hidden), MARGIN, footer, { size: 24, color: COLOR.muted });
  text(texts.site, right, footer, { size: 24, color: COLOR.muted, align: 'right' });
  return { blob: await toPng(), coverFailed: Boolean(coverUrl) && !coverImage };
}
