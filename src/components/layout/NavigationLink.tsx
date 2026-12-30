import { useContext, useLayoutEffect, useRef } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { PendingScreen } from '@/components/layout/useScreenChange';
import { slideMark } from '@/lib/appearance/screenMotion';

export type NavigationItem = {
  to: string;
  label: string;
  compactLabel?: string;
  icon: LucideIcon;
  /** La acción destacada del rol: una por menú. */
  accent?: boolean;
  /** Solo va en el sidebar: en celular está en el menú de la cuenta. */
  sidebarOnly?: boolean;
  /** Otras rutas que también marcan esta opción como activa. */
  also?: string[];
  end?: boolean;
};

export function NavigationLink({
  item,
  compact = false,
  collapsed = false,
}: {
  item: NavigationItem;
  compact?: boolean;
  collapsed?: boolean;
}) {
  const active = useIsActive(item);
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={collapsed || compact ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      className={`app-sidebar__link${active ? ' is-active' : ''}${item.accent ? ' is-accent' : ''}${compact ? ' is-compact' : ''}`}
    >
      {active && <ActiveMark />}
      <item.icon aria-hidden="true" />
      <span aria-hidden={collapsed || undefined}>
        {compact ? (item.compactLabel ?? item.label) : item.label}
      </span>
    </NavLink>
  );
}

function useIsActive({ to, end, also }: NavigationItem) {
  const location = useLocation();
  const pending = useContext(PendingScreen);
  const path = pending ?? location.pathname;
  const hash = pending ? '' : location.hash;
  if (also?.some((prefix) => path.startsWith(prefix))) return true;
  if (to.includes('#')) return `${path}${hash}` === to;
  return matchPath({ path: to, end }, path) !== null && !(to === '/dashboard' && hash);
}

/** El fondo de la opción activa, aparte para poder deslizarlo desde la anterior. */
function ActiveMark() {
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => slideMark(mark.current!), []);
  return <i ref={mark} className="app-sidebar__mark" aria-hidden="true" />;
}
