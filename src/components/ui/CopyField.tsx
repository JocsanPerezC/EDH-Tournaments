import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Texto de solo lectura (un enlace o un código) con el botón de copiar dentro del campo. */
export function CopyField({
  value,
  label,
  copyLabel,
  onCopy,
  className = '',
}: {
  value: string;
  label: string;
  copyLabel: string;
  onCopy: () => void;
  className?: string;
}) {
  return (
    <span className={`copy-field ${className}`.trim()}>
      <input
        readOnly
        value={value}
        aria-label={label}
        className="app-field"
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--icon app-button--quiet"
        aria-label={copyLabel}
        title={copyLabel}
        disabled={!value}
        onClick={onCopy}
      >
        <Copy size={16} aria-hidden="true" />
      </Button>
    </span>
  );
}
