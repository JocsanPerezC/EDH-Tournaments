import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Dos o tres opciones a la vista, en una fila, y una línea que explica la elegida. */
export function SegmentedChoice<T extends string>({
  legend,
  legendHidden,
  options,
  value,
  hint,
  disabled,
  onChange,
}: {
  legend: string;
  /** Cuando un título al lado ya lo dice. */
  legendHidden?: boolean;
  options: { value: T; label: string; icon: LucideIcon }[];
  value: T;
  hint?: string;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset
      className="segmented-choice"
      disabled={disabled}
      aria-describedby={hint ? id : undefined}
    >
      <legend className={legendHidden ? 'sr-only' : undefined}>{legend}</legend>
      <div className="segmented-choice__options">
        {options.map(({ value: option, label, icon: Icon }) => (
          <label key={option} className={option === value ? 'is-selected' : undefined}>
            <input
              className="sr-only"
              type="radio"
              name={id}
              checked={option === value}
              onChange={() => onChange(option)}
            />
            <Icon aria-hidden size={16} />
            {label}
          </label>
        ))}
      </div>
      {hint && (
        <p className="venue-hint" id={id}>
          {hint}
        </p>
      )}
    </fieldset>
  );
}
