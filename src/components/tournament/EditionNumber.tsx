import { useTranslation } from 'react-i18next';

/** Posición del torneo dentro de su evento. No depende del nombre, que el organizador puede cambiar. */
export function EditionNumber({ number, total }: { number?: number; total?: number | null }) {
  const { t } = useTranslation();
  if (!number) return null;
  return (
    <span className="events-state">
      {total && number <= total
        ? t('app.events.editionOf', { number, total })
        : t('app.events.edition', { number })}
    </span>
  );
}
