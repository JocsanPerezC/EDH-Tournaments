import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useAnchoredLayer } from '@/components/ui/useAnchoredLayer';
import type { FilterOption } from '@/components/ui/FilterControls';

export type FilterGroup = {
  /** Nombre del grupo de opciones (atributo name de los radios). */
  name: string;
  label: string;
  value: string;
  options: FilterOption<string>[];
  onChange: (value: string) => void;
};

/**
 * Un solo botón "Filtros" que abre un panel con varios grupos (estado, formato, orden...).
 * Cada grupo son radios nativos dentro de un fieldset: flechas para cambiar dentro del grupo,
 * Tab para pasar al siguiente. Cada elección se aplica al momento y el panel sigue abierto;
 * se cierra con Escape o con un clic fuera.
 */
export function FilterMenu({
  label,
  groups,
  active,
  clearLabel,
  onClear,
  children,
}: {
  label: string;
  groups: FilterGroup[];
  /** Un campo que no es una lista de opciones, como una fecha; va antes de los grupos. */
  children?: ReactNode;
  /** Hay algo distinto de lo predeterminado: el botón se marca y aparece "Limpiar". */
  active: boolean;
  clearLabel: string;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const layer = useAnchoredLayer(button, open);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    // Al abrir, el foco va a la opción elegida del primer grupo.
    panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div
      className="app-filter-menu"
      ref={root}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        close();
      }}
    >
      <button
        ref={button}
        type="button"
        className={`app-filter-select__button${active ? ' is-active' : ''}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        onClick={() => {
          if (open) return setOpen(false);
          layer.place();
          setOpen(true);
        }}
      >
        <span>{label}</span>
        <ChevronDown aria-hidden="true" className="app-filter-select__chevron" />
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={`${id}-panel`}
            role="group"
            aria-label={label}
            className="app-filter-menu__panel"
            style={layer.style}
            onKeyDown={(event) => {
              // El panel vive al final del body: al salir con Tab se vuelve al botón.
              if (event.key !== 'Tab') return;
              const stops = [
                ...(panel.current?.querySelectorAll<HTMLElement>(
                  'input:checked, input:not([type=radio]), button',
                ) ?? []),
              ];
              const edge = event.shiftKey ? stops[0] : stops.at(-1);
              if (document.activeElement !== edge) return;
              event.preventDefault();
              close();
            }}
          >
            {children}
            {groups.map((group) => (
              <fieldset key={group.name}>
                <legend>{group.label}</legend>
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
                    <Check aria-hidden="true" className="app-filter-select__check" />
                    <span className="app-filter-select__label">{option.label}</span>
                    {option.count !== undefined && (
                      <span className="app-filter-select__count">{option.count}</span>
                    )}
                  </label>
                ))}
              </fieldset>
            ))}
            {active && (
              <div className="app-filter-menu__footer">
                <button type="button" className="app-action-muted" onClick={onClear}>
                  {clearLabel}
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
