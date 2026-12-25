import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type InputHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useAnchoredLayer } from '@/components/ui/useAnchoredLayer';
import type { FilterOption } from '@/components/ui/FilterControls';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * Campo de formulario para listas largas: al escribir se filtran las opciones (patrón combobox
 * de ARIA). El foco no sale del campo; Enter, o Tab tras escribir, elige la opción marcada y, si
 * se cierra sin elegir, conserva el valor anterior.
 * Va dentro de un <label>, que le da el nombre accesible.
 */
export function SearchSelect<T extends string>({
  options,
  value,
  onChange,
  emptyLabel,
  inputProps,
}: {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  emptyLabel: string;
  /** id, disabled o los atributos de error del campo. */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  const layer = useAnchoredLayer(field, open);
  const label = options.find((option) => option.value === value)?.label ?? value;
  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = options.filter((option) => {
    const text = plain(option.label);
    return words.every((word) => text.includes(word));
  });

  useEffect(() => {
    if (open)
      document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  const show = () => {
    if (open) return;
    layer.place();
    setQuery('');
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
    setOpen(true);
  };
  const choose = (option: FilterOption<T> | undefined) => {
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(Math.max(0, Math.min(matches.length - 1, active + step)));
    } else if (open && event.key === 'Enter') {
      event.preventDefault(); // Elige la opción en vez de enviar el formulario.
      choose(matches[active]);
    } else if (open && event.key === 'Tab' && words.length) {
      choose(matches[active]); // Lo escrito no se pierde al pasar al campo siguiente.
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation(); // Cierra la lista y no el diálogo que la contiene.
      setOpen(false);
    }
  };

  return (
    <span className="app-search-select">
      <input
        {...inputProps}
        ref={field}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        className="app-field"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && matches[active] ? `${id}-option-${active}` : undefined}
        placeholder={label}
        value={open ? query : label}
        onClick={show}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          // Al escribir con la lista cerrada (llegando con Tab) se busca solo lo nuevo.
          const text = event.target.value;
          if (!open) show();
          setQuery(!open && text.startsWith(label) ? text.slice(label.length) : text);
          setActive(0);
        }}
      />
      <ChevronDown aria-hidden="true" />
      {open &&
        createPortal(
          <ul
            id={`${id}-list`}
            role="listbox"
            className="app-filter-select__list"
            style={{ ...layer.style, maxHeight: Math.min(320, Number(layer.style?.maxHeight)) }}
            onMouseDown={(event) => event.preventDefault()} // El foco sigue en el campo.
          >
            {matches.map((option, index) => (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={option.value === value}
                className={index === active ? 'is-active' : undefined}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
              >
                <Check aria-hidden="true" className="app-filter-select__check" />
                <span className="app-filter-select__label">{option.label}</span>
              </li>
            ))}
            {!matches.length && (
              <li role="option" aria-selected="false" aria-disabled="true">
                {emptyLabel}
              </li>
            )}
          </ul>,
          document.body,
        )}
    </span>
  );
}
