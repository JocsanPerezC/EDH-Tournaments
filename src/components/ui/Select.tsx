import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useAnchoredLayer } from '@/components/ui/useAnchoredLayer';
import { plainText } from '@/domain/places';

export type SelectOption<T extends string> = {
  value: T;
  label: string;
  /** Cantidad de elementos de la opción; se muestra en la lista abierta, a la derecha. */
  count?: number;
};

/**
 * Lista desplegable de la app, para no usar <select>: la del navegador la dibuja el sistema y no
 * se le puede dar estilo (patrón listbox de ARIA). Se maneja con flechas, Inicio/Fin o la primera
 * letra; Enter o Espacio eligen, y Escape o Tab cierran. Con `name`, su valor viaja en el
 * formulario. Para listas largas, `SearchSelect`.
 */
export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  id: fieldId,
  name,
  placeholder,
  disabled,
  pill = false,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}: {
  /** Nombre accesible; la etiqueta visible la pone quien lo usa. */
  label: string;
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  id?: string;
  name?: string;
  /** Lo que se lee cuando `value` no es ninguna de las opciones. */
  placeholder?: string;
  disabled?: boolean;
  /** Forma de pill, para los filtros; sin ella, se ve como un campo de formulario. */
  pill?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const layer = useAnchoredLayer(button, open);
  const found = options.find((option) => option.value === value);
  const selected = found ?? (placeholder ? undefined : options[0]);
  const text = selected?.label ?? placeholder ?? '';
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
    setActive(Math.max(0, options.indexOf(selected!)));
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
    } else if (event.key.length === 1) {
      // Una letra lleva a la siguiente opción que empieza así, como en un <select>.
      const letter = plainText(event.key);
      const next = [...options.keys()]
        .map((index) => (active + 1 + index) % options.length)
        .find((index) => plainText(options[index].label).startsWith(letter));
      if (next !== undefined) setActive(next);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      // La lista vive al final del body: Tab vuelve al botón en vez de saltar fuera de la página.
      event.preventDefault();
      event.stopPropagation(); // Escape cierra la lista y no el diálogo que la contiene.
      close();
    }
  };

  return (
    <span className={`app-filter-select${pill ? '' : ' app-filter-select--field'}`} ref={root}>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <button
        ref={button}
        id={fieldId}
        type="button"
        className={pill ? 'app-filter-select__button' : 'app-field'}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label}: ${text}`}
        title={pill ? label : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onButtonKeyDown}
      >
        <span>{text}</span>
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
            // Un campo abre la lista de su mismo ancho.
            style={pill ? layer.style : { ...layer.style, width: layer.style?.minWidth }}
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
