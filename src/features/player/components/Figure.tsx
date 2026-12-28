import type { ReactNode } from 'react';

/** Una cifra con su nombre y un detalle. Va dentro de `<dl className="figures">`. */
export function Figure({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong>
        {note && <span>{note}</span>}
      </dd>
    </div>
  );
}
