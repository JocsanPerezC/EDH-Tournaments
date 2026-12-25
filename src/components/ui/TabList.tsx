import type { KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Mueve el foco y la selección con las flechas, Inicio y Fin. */
function changeTab(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const current = tabs.indexOf(event.target as HTMLButtonElement);
  const targets: Record<string, number> = {
    ArrowLeft: (current - 1 + tabs.length) % tabs.length,
    ArrowRight: (current + 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  };
  const next = tabs[targets[event.key]];
  if (!next) return;
  event.preventDefault();
  next.focus();
  next.click();
}

/** Pestañas de una pantalla. El panel usa `id` y se etiqueta con `id + '-' + key`. */
export function TabList<Key extends string>({
  id,
  label,
  tabs,
  value,
  onChange,
}: {
  id: string;
  label: string;
  tabs: { key: Key; label: string; icon: LucideIcon }[];
  value: Key;
  onChange: (key: Key) => void;
}) {
  return (
    <div className="tab-list" role="tablist" aria-label={label} onKeyDown={changeTab}>
      {tabs.map(({ key, label: text, icon: Icon }) => (
        <button
          type="button"
          key={key}
          id={id + '-' + key}
          role="tab"
          tabIndex={value === key ? 0 : -1}
          aria-selected={value === key}
          aria-controls={id}
          onClick={() => onChange(key)}
        >
          <Icon size={18} aria-hidden />
          {text}
        </button>
      ))}
    </div>
  );
}
