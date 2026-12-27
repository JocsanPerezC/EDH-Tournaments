import { useEffect, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAnchoredLayer } from '@/components/ui/useAnchoredLayer';
import { useMenu } from '@/components/ui/useMenu';

export type MenuAction = {
  label: string;
  icon: LucideIcon;
  danger?: boolean;
  disabled?: boolean;
  /** Texto corto debajo de la etiqueta; si está deshabilitada, por qué. */
  help?: string;
} & (
  | { to: string }
  /** Página de otro sitio: se abre en otra pestaña. */
  | { href: string }
  | { onSelect: () => void }
);

/**
 * Botón «⋯» con las acciones que no compiten con la principal de la pantalla. El menú va en un
 * portal al body, así no lo recorta una lista o tabla con scroll. Flechas para moverse; Tab o
 * Escape lo cierran y devuelven el foco al botón.
 */
export function ActionMenu({
  label,
  actions,
  trigger: content,
  className = 'app-button app-button--secondary app-button--icon',
  centered,
}: {
  label: string;
  actions: MenuAction[];
  /** Contenido visible del botón; sin él, «⋯» con `label` como nombre accesible. */
  trigger?: ReactNode;
  className?: string;
  /** El menú sale centrado sobre el botón. */
  centered?: boolean;
}) {
  const { open, setOpen, container, trigger, layer, id, onBlur } = useMenu();
  const { style, place } = useAnchoredLayer(trigger, open, centered);
  const items = () => [
    ...(layer.current?.querySelectorAll<HTMLElement>('a, button:not(:disabled)') ?? []),
  ];
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  useEffect(() => {
    if (open)
      layer.current
        ?.querySelector<HTMLElement>('a, button:not(:disabled)')
        ?.focus({ preventScroll: true });
  }, [open, layer]);

  const onKeyDown = (event: KeyboardEvent) => {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = {
      ArrowDown: (index + 1) % list.length,
      ArrowUp: (index - 1 + list.length) % list.length,
      Home: 0,
      End: list.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      list[moves[event.key]]?.focus();
    } else if (event.key === 'Tab') {
      // El menú vive al final del body: Tab vuelve al botón en vez de salir de la página.
      event.preventDefault();
      close();
    }
  };

  return (
    <div className="app-action-menu" ref={container} onBlur={onBlur}>
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        className={className}
        aria-label={content ? undefined : label}
        title={content ? undefined : label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (!open) place();
          setOpen(!open);
        }}
      >
        {content ?? <Ellipsis size={18} aria-hidden="true" />}
      </Button>
      {open &&
        createPortal(
          <div
            id={id}
            ref={layer}
            className="app-menu is-floating"
            role="group"
            aria-label={label}
            style={style}
            onKeyDown={onKeyDown}
          >
            {actions.map(({ label: text, icon: Icon, danger, disabled, help, ...action }) =>
              'to' in action ? (
                <Link key={text} to={action.to} onClick={() => setOpen(false)}>
                  <Icon aria-hidden="true" />
                  <span>
                    {text}
                    {help && <small>{help}</small>}
                  </span>
                </Link>
              ) : 'href' in action ? (
                <a
                  key={text}
                  href={action.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpen(false)}
                >
                  <Icon aria-hidden="true" />
                  {text}
                </a>
              ) : (
                <button
                  key={text}
                  type="button"
                  disabled={disabled}
                  className={danger ? 'is-danger' : undefined}
                  onClick={() => {
                    close(); // Un diálogo que se abra después devolverá el foco a este botón.
                    action.onSelect();
                  }}
                >
                  <Icon aria-hidden="true" />
                  <span>
                    {text}
                    {help && <small>{help}</small>}
                  </span>
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
