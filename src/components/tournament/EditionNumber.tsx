import { useTranslation } from 'react-i18next';

/** Posición del torneo dentro de su evento. No depende del nombre, que el organizador puede cambiar. */
export function EditionNumber({
  number,
  total,
  name,
}: {
  number?: number;
  total?: number | null;
  /** Nombre del torneo a la vista: si ya dice «Fecha 1», no se repite. */
  name?: string;
}) {
  const { t } = useTranslation();
  if (!number) return null;
  if (total && number <= total)
    return <span className="events-state">{t('app.events.editionOf', { number, total })}</span>;
  const label = t('app.events.edition', { number });
  return name?.endsWith(label) ? null : <span className="events-state">{label}</span>;
}
