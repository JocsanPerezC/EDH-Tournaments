import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';

/** Menú que se abre con un botón y se cierra con Escape, un clic fuera o al salir con el teclado. */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  /** Solo si el menú se dibuja fuera de `container` (en un portal). */
  const layer = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!container.current?.contains(target) && !layer.current?.contains(target)) setOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Dentro de una ventana, Escape cierra solo el menú.
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeWithEscape, true);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeWithEscape, true);
    };
  }, [open]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    // Un clic en una zona sin foco no trae destino.
    const target = event.relatedTarget;
    if (target && !event.currentTarget.contains(target) && !layer.current?.contains(target))
      setOpen(false);
  };
  return { open, setOpen, container, trigger, layer, id, onBlur };
}
