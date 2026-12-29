import { useTranslation } from 'react-i18next';
import type { PlayerDeck } from '@/domain/types';
import { ColorPips } from '@/components/decks/ColorPips';

/** Comandante (o nombre del mazo) con sus colores; si hay enlace, abre la lista en otra pestaña. */
export function PlayerDeckTag({ deck }: { deck?: PlayerDeck }) {
  const { t } = useTranslation();
  if (!deck) return null;
  const label = deck.commander ?? deck.name;
  // «Atraxa, Praetors' Voice»: donde no cabe, el CSS oculta el título y queda «Atraxa».
  const comma = deck.commander ? label.indexOf(',') : -1;
  const end = comma > 0 ? comma : label.length;
  const content = (
    <>
      <ColorPips colors={deck.colors} />
      <span>
        {label.slice(0, end)}
        {end < label.length && <span className="player-deck-tag__title">{label.slice(end)}</span>}
      </span>
    </>
  );
  return deck.url ? (
    <a
      className="player-deck-tag"
      href={deck.url}
      target="_blank"
      rel="noreferrer"
      title={t('app.decks.openDeck', { name: deck.name })}
    >
      {content}
    </a>
  ) : (
    <span className="player-deck-tag" title={deck.name}>
      {content}
    </span>
  );
}
