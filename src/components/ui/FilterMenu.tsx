import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FilterOption } from '@/components/ui/FilterControls';
import { Modal } from '@/components/ui/modal';

export type FilterGroup = {
  /** Nombre del grupo de opciones (atributo name de los radios). */
  name: string;
  label: string;
  value: string;
  options: FilterOption<string>[];
  onChange: (value: string) => void;
};

/**
 * Un solo botón «Filtros» por lista, que abre una ventana con todos sus filtros y el orden.
 * Cada grupo son radios nativos dentro de un fieldset: flechas para cambiar dentro del grupo,
 * Tab para pasar al siguiente. Cada elección se aplica al momento; el botón de abajo dice
 * cuántos resultados quedan y cierra.
 */
export function FilterMenu({
  groups,
  active,
  applied,
  results,
  onClear,
  children,
}: {
  groups: FilterGroup[];
  /** Un campo que no es una lista de opciones, como una fecha; va antes de los grupos. */
  children?: ReactNode;
  /** Hay algo distinto de lo predeterminado: el botón se marca y aparece «Limpiar». */
  active: boolean;
  /** Cuántos filtros hay puestos, para decirlo en el botón. */
  applied?: number;
  /** Cuántos elementos quedan con lo elegido. */
  results: number;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  const title = t('app.dashboard.filters.menu');
  const label = title + (applied ? ' · ' + applied : '');

  return (
    <div className="app-filter-menu">
      <button
        type="button"
        className={`app-filter-select__button${active ? ' is-active' : ''}`}
        title={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal aria-hidden="true" className="app-filter-menu__icon" />
        <span>{label}</span>
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)} dialogClassName="filter-dialog">
          <div className="app-filter-menu__groups">
            {children}
            {groups.map((group) => (
              <fieldset key={group.name}>
                <legend>{group.label}</legend>
                <div className="app-filter-menu__options">
                  {group.options.map((option) => (
                    <label key={option.value} className="app-filter-menu__option">
                      <input
                        type="radio"
                        className="sr-only"
                        name={`${id}-${group.name}`}
                        value={option.value}
                        checked={group.value === option.value}
                        onChange={() => group.onChange(option.value)}
                      />
                      {group.value === option.value && <Check aria-hidden="true" />}
                      <span>{option.label}</span>
                      {option.count !== undefined && <small>{option.count}</small>}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="app-filter-menu__footer">
            {active && (
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={onClear}
              >
                {t('app.dashboard.filters.clear')}
              </Button>
            )}
            <Button
              type="button"
              className="app-button app-button--primary"
              onClick={() => setOpen(false)}
            >
              {t('app.dashboard.filters.show', { count: results })}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
