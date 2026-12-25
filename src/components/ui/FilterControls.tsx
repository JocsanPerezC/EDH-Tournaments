import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useAnchoredLayer } from '@/components/ui/useAnchoredLayer';

export type FilterOption<T extends string> = {
  value: T;
  label: string;
  /** Cantidad de elementos de la opción; se muestra en la lista abierta, a la derecha. */
  count?: number;
};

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

/**
 * Filtro desplegable con forma de pill. La lista es propia (patrón listbox de ARIA) porque la
 * del <select> nativo la dibuja el sistema y no se le puede dar estilo. Se maneja con flechas,
 * Inicio/Fin, Enter o Espacio para elegir y Escape o Tab para cerrar.
 */
export function FilterSelect<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const layer = useAnchoredLayer(button, open);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];
  const optionId = (index: number) => `${id}-option-${index}`;

  // Abierta: el foco pasa a la lista y un clic fuera la cierra.
  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !list.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  // La opción activa siempre queda a la vista cuando la lista tiene scroll.
  useEffect(() => {
    if (open)
      document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  const show = () => {
    layer.place();
    setActive(selectedIndex);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const choose = (index: number) => {
    onChange(options[index].value);
    close();
  };
  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      show();
    }
  };
  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      // La lista vive al final del body: Tab vuelve al botón en vez de saltar fuera de la página.
      event.preventDefault();
      close();
    }
  };

  return (
    <span className="app-filter-select" ref={root}>
      <button
        ref={button}
        type="button"
        className="app-filter-select__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label}: ${selected?.label ?? ''}`}
        title={label}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onButtonKeyDown}
      >
        <span>{selected?.label}</span>
        <ChevronDown aria-hidden="true" className="app-filter-select__chevron" />
      </button>
      {open &&
        createPortal(
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={optionId(active)}
            className="app-filter-select__list"
            style={layer.style}
            onKeyDown={onListKeyDown}
          >
            {options.map((option, index) => (
              // El teclado se maneja en la lista (aria-activedescendant); cada opción solo recibe clics.
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={option.value === value}
                className={index === active ? 'is-active' : undefined}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(index)}
              >
                <Check aria-hidden="true" className="app-filter-select__check" />
                <span className="app-filter-select__label">{option.label}</span>
                {option.count !== undefined && (
                  <span className="app-filter-select__count">{option.count}</span>
                )}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </span>
  );
}
