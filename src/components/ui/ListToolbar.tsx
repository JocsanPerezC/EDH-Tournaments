import type { ReactNode } from 'react';
import { SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/FilterControls';
import { FilterMenu } from '@/components/ui/FilterMenu';
import type { ListFilters } from '@/components/ui/useListFilters';

/** Buscador, cantidad y «Filtros» de una lista (`useListFilters`). `children` son sus acciones. */
export function ListToolbar({
  list,
  searchLabel,
  totalLabel,
  children,
}: {
  list: ListFilters;
  searchLabel: string;
  totalLabel: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { visible, total, query, active, groups } = list;
  // Con un solo elemento no hay qué buscar.
  const useful = total > 1;
  if (!useful && !children) return null;
  return (
    <div className="dashboard-filters">
      {useful && <SearchField value={query} onChange={list.setQuery} label={searchLabel} />}
      <div className="dashboard-filters__end">
        {useful && (
          <>
            <span className="dashboard-filters__total" aria-live="polite">
              {query.trim() || active
                ? t('app.dashboard.filters.shown', { shown: visible.length, total })
                : totalLabel}
            </span>
            {groups.length > 0 && (
              <FilterMenu
                label={t('app.dashboard.filters.menu')}
                active={active}
                clearLabel={t('app.dashboard.filters.clear')}
                onClear={list.clearFilters}
                groups={groups}
              />
            )}
          </>
        )}
        {children}
      </div>
    </div>
  );
}

/** Cuando nada coincide: lo dice y deja limpiar la búsqueda y los filtros. */
export function NoMatches({ list, children }: { list: ListFilters; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="app-empty-state">
      <span aria-hidden="true">
        <SearchX />
      </span>
      <p>{children}</p>
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--secondary"
        onClick={list.clearAll}
      >
        {t('app.dashboard.filters.clear')}
      </Button>
    </div>
  );
}
