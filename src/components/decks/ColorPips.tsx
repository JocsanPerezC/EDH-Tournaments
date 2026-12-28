import { useTranslation } from 'react-i18next';
import w from 'mana-font/svg/w.svg';
import u from 'mana-font/svg/u.svg';
import b from 'mana-font/svg/b.svg';
import r from 'mana-font/svg/r.svg';
import g from 'mana-font/svg/g.svg';
import c from 'mana-font/svg/c.svg';

const COLORS = ['W', 'U', 'B', 'R', 'G'] as const;
const SYMBOLS = { W: w, U: u, B: b, R: r, G: g, C: c };

/**
 * Identidad de color como puntos de maná (W, U, B, R, G); incoloro si no tiene ninguno.
 * `symbols` los dibuja con el símbolo de cada color, como en las cartas.
 */
export function ColorPips({ colors, symbols }: { colors: string; symbols?: boolean }) {
  const { t } = useTranslation();
  const present = COLORS.filter((color) => colors.includes(color));
  const label = present.length
    ? present.map((color) => t(`app.decks.colors.${color}`)).join(', ')
    : t('app.decks.colors.C');
  return (
    <span
      className={`deck-pips${symbols ? ' deck-pips--symbols' : ''}`}
      role="img"
      aria-label={label}
      title={label}
    >
      {(present.length ? present : (['C'] as const)).map((color) => (
        <i key={color} className={`deck-pip deck-pip--${color}`} aria-hidden="true">
          {symbols && <i style={{ maskImage: `url("${SYMBOLS[color]}")` }} />}
        </i>
      ))}
    </span>
  );
}
