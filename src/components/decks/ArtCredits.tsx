import { useTranslation } from 'react-i18next';
import type { Commander } from '@/domain/commanders';

/** Quién hizo el arte de las cartas que se muestran sin pie propio; lo pide Scryfall. */
export function ArtCredits({
  commanders,
  artists,
}: {
  commanders: (Commander | undefined)[];
  artists: Record<string, string>;
}) {
  const { t } = useTranslation();
  const credits = new Map(
    commanders.flatMap((commander) =>
      commander?.image
        ? [[commander.name, `${commander.name} (${artists[commander.image] ?? 'Scryfall'})`]]
        : [],
    ),
  );
  if (!credits.size) return null;
  return (
    <p className="art-credits">
      {t('app.decks.artCredits', { cards: [...credits.values()].join('; ') })}
    </p>
  );
}
