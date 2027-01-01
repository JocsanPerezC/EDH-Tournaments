import { useLayoutEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { useIsActive } from '@/components/layout/useIsActive';
import { slideMark } from '@/lib/appearance/screenMotion';

export type NavigationItem = {
  to: string;
  label: string;
  compactLabel?: string;
  icon: LucideIcon;
  /** La acción destacada del rol: una por menú. */
  accent?: boolean;
  /** Solo va en la cabecera: en celular está en el menú de la cuenta. */
  wideOnly?: boolean;
  /** Otras rutas que también marcan esta opción como activa. */
  also?: string[];
  end?: boolean;
  /** Algo por atender ahí: cuánto y cómo se dice. */
  pending?: { count: number; label: string };
};

export function NavigationLink({
  item,
  compact = false,
}: {
  item: NavigationItem;
  compact?: boolean;
}) {
  const active = useIsActive(item);
  const name = item.pending?.count ? `${item.label}. ${item.pending.label}` : item.label;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={compact ? name : undefined}
      className={`app-sidebar__link${active ? ' is-active' : ''}${item.accent ? ' is-accent' : ''}${compact ? ' is-compact' : ''}`}
    >
      {active && <ActiveMark />}
      <item.icon aria-hidden="true" />
      <span>{compact ? (item.compactLabel ?? item.label) : item.label}</span>
      {item.pending && item.pending.count > 0 && (
        <b className="friend-count">
          {item.pending.count}
          <span className="sr-only"> {item.pending.label}</span>
        </b>
      )}
    </NavLink>
  );
}

/** El fondo de la opción activa, aparte para poder deslizarlo desde la anterior. */
export function ActiveMark({ className = 'app-sidebar__mark' }: { className?: string }) {
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => slideMark(mark.current!), []);
  return <i ref={mark} className={className} aria-hidden="true" />;
}
