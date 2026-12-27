import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { DEFAULT_FORMAT, FORMATS, knownFormat } from '@/domain/formats';

/** Formato del torneo. Uno escrito a mano antes de existir la lista se conserva como opción. */
export function FormatSelect({
  id,
  name,
  initial,
  onChange,
}: {
  id?: string;
  name: string;
  /** Formato ya guardado; sin él, el primero de la lista. */
  initial?: string;
  onChange?: (format: string) => void;
}) {
  const { t } = useTranslation();
  const [saved] = useState(() => knownFormat(initial || DEFAULT_FORMAT));
  const [format, setFormat] = useState(saved);
  const names: string[] = [...FORMATS];
  if (!names.includes(saved)) names.push(saved);
  return (
    <Select
      id={id}
      name={name}
      label={t('app.createTournament.format')}
      options={names.map((value) => ({ value, label: value }))}
      value={format}
      onChange={(next) => {
        setFormat(next);
        onChange?.(next);
      }}
    />
  );
}
