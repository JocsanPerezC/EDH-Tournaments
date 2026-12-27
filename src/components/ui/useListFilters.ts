import { useSearchParams } from 'react-router-dom';
import type { FilterGroup } from '@/components/ui/FilterMenu';
import { plainText } from '@/domain/places';

export type ListFilter<T> = {
  /** Nombre del filtro en la URL. */
  name: string;
  label: string;
  /** La primera es «todos», con valor vacío. */
  options: { value: string; label: string }[];
  matches: (item: T, value: string) => boolean;
};

/** Búsqueda y filtros de una lista, en la URL para que sobrevivan a recargar o volver. */
export function useListFilters<T>(
  items: T[],
  textOf: (item: T) => string,
  filters: ListFilter<T>[],
) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const change = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [name, value] of Object.entries(changes))
          if (value) next.set(name, value);
          else next.delete(name);
        return next;
      },
      { replace: true },
    );
  // Un valor desconocido en la URL se ignora.
  const chosen = filters.map((filter) => {
    const value = params.get(filter.name) ?? '';
    return {
      ...filter,
      value: filter.options.some((option) => option.value === value) ? value : '',
    };
  });
  const searched = items.filter((item) => plainText(textOf(item)).includes(plainText(query)));
  const passing = (except?: string) =>
    searched.filter((item) =>
      chosen.every(({ name, value, matches }) => name === except || !value || matches(item, value)),
    );
  const noFilters = Object.fromEntries(filters.map(({ name }) => [name, '']));

  return {
    visible: passing(),
    total: items.length,
    query,
    setQuery: (value: string) => change({ q: value }),
    /** Hay filtros elegidos, sin contar la búsqueda. */
    active: chosen.some(({ value }) => value),
    clearFilters: () => change(noFilters),
    clearAll: () => change({ ...noFilters, q: '' }),
    groups: chosen.map(({ name, label, value, options, matches }): FilterGroup => {
      const others = passing(name);
      return {
        name,
        label,
        value,
        onChange: (next) => change({ [name]: next }),
        options: options.map((option) => ({
          ...option,
          count: others.filter((item) => !option.value || matches(item, option.value)).length,
        })),
      };
    }),
  };
}

export type ListFilters = Omit<ReturnType<typeof useListFilters>, 'visible'> & {
  visible: unknown[];
};
