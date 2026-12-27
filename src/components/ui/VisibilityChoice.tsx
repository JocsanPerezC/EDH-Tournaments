import { useId } from 'react';
import { Globe, Link2, LockKeyhole, type LucideIcon } from 'lucide-react';

const icons: Record<'private' | 'unlisted' | 'public', LucideIcon> = {
  private: LockKeyhole,
  unlisted: Link2,
  public: Globe,
};

/** Quién ve algo, con las opciones a la vista y una línea que explica la elegida. */
export function VisibilityChoice<T extends keyof typeof icons>({
  legend,
  options,
  value,
  hint,
  disabled,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  hint: string;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset className="visibility-choice" disabled={disabled} aria-describedby={id}>
      <legend>{legend}</legend>
      <div className="visibility-choice__options">
        {options.map((option) => {
          const Icon: LucideIcon = icons[option.value];
          return (
            <label
              key={option.value}
              className={option.value === value ? 'is-selected' : undefined}
            >
              <input
                className="sr-only"
                type="radio"
                name={id}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
              />
              <Icon aria-hidden size={16} />
              {option.label}
            </label>
          );
        })}
      </div>
      <p className="venue-hint" id={id}>
        {hint}
      </p>
    </fieldset>
  );
}
