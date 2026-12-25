import type { ReactNode } from 'react';
import { FieldError } from '@/components/ui/FieldError';

/** Etiqueta, campo, ayuda y error, siempre en el mismo orden. */
export function LabelledField({
  name,
  label,
  help,
  error,
  children,
}: {
  name: string;
  label: string;
  help?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {help}
      <div aria-live="polite">
        <FieldError id={`${name}-error`} error={error} />
      </div>
    </div>
  );
}
