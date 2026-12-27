import { useState, type SelectHTMLAttributes } from 'react';
import { DEFAULT_FORMAT, FORMATS, knownFormat } from '@/domain/formats';

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'defaultValue' | 'value'> & {
  /** Formato ya guardado; sin él, el primero de la lista. */
  initial?: string;
};

/** Formato del torneo. Uno escrito a mano antes de existir la lista se conserva como opción. */
export function FormatSelect({ initial, ...props }: Props) {
  const [saved] = useState(() => knownFormat(initial || DEFAULT_FORMAT));
  const options: string[] = [...FORMATS];
  if (!options.includes(saved)) options.push(saved);
  return (
    <select {...props} defaultValue={saved}>
      {options.map((format) => (
        <option key={format}>{format}</option>
      ))}
    </select>
  );
}
