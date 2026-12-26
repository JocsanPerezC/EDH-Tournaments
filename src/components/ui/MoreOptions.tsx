import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';

/** «Más opciones» de un formulario. Plegado, el resumen dice con qué valores quedará. */
export function MoreOptions({
  summary,
  open: controlled,
  onOpenChange,
  className = '',
  children,
}: {
  summary: string;
  /** Solo si el formulario necesita abrirlo, por ejemplo al fallar un campo de adentro. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  return (
    <details
      className={`more-options ${className}`.trim()}
      open={open}
      onToggle={(event) => {
        setOwn(event.currentTarget.open);
        onOpenChange?.(event.currentTarget.open);
      }}
    >
      <summary>
        <span>
          <strong>{t('app.common.moreOptions')}</strong>
          {!open && <small>{summary}</small>}
        </span>
        <ChevronDown aria-hidden size={18} />
      </summary>
      {children}
    </details>
  );
}
