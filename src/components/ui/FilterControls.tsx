import { Search } from 'lucide-react';
import { Select, type SelectOption } from '@/components/ui/Select';

export type FilterOption<T extends string> = SelectOption<T>;

/** Buscador con ícono; la etiqueta visible es el placeholder y también su nombre accesible. */
export function SearchField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <label className="app-search">
      <Search aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="app-field"
        placeholder={label}
        aria-label={label}
      />
    </label>
  );
}

/** Filtro desplegable con forma de pill, con la misma lista que los campos de formulario. */
export function FilterSelect<T extends string>(props: {
  label: string;
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return <Select {...props} pill />;
}
