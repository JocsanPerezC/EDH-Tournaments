import { useTranslation } from 'react-i18next';
import { useListFilters } from '@/components/ui/useListFilters';

const COLORS = ['W', 'U', 'B', 'R', 'G', 'C'];

/** `C` es un comandante incoloro; un mazo sin comandante no tiene color conocido. */
const hasColor = ({ commander, colors }: { commander?: string; colors: string }, color: string) =>
  color === 'C' ? Boolean(commander) && !colors : colors.includes(color);

/** Busca mazos por nombre o comandante y los filtra por color. */
export function useDeckFilters<T extends { name: string; commander?: string; colors: string }>(
  decks: T[],
) {
  const { t } = useTranslation();
  const present = COLORS.filter((color) => decks.some((deck) => hasColor(deck, color)));
  return useListFilters(decks, ({ name, commander }) => `${name} ${commander ?? ''}`, [
    ...(present.length > 1
      ? [
          {
            name: 'color',
            label: t('app.decks.filters.color'),
            options: [
              { value: '', label: t('app.decks.filters.anyColor') },
              ...present.map((value) => ({ value, label: t(`app.decks.colors.${value}`) })),
            ],
            matches: hasColor,
          },
        ]
      : []),
  ]);
}
