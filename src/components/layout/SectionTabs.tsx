import { NavLink } from 'react-router-dom';
import { ActiveMark, type NavigationItem } from '@/components/layout/NavigationLink';
import { useIsActive } from '@/components/layout/useIsActive';

/**
 * Secciones de un torneo o de un evento, en la franja de su nombre (`PageLine`). En celular se
 * reparten el ancho, sin deslizar, y quedan a la vista al bajar: cinco como máximo.
 */
export function SectionTabs({ label, items }: { label: string; items: NavigationItem[] }) {
  return (
    <nav className="section-tabs" aria-label={label}>
      {items.map((item) => (
        <SectionTab key={item.to} item={item} />
      ))}
    </nav>
  );
}

function SectionTab({ item }: { item: NavigationItem }) {
  const active = useIsActive(item);
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={active ? 'is-active' : undefined}
      aria-label={item.compactLabel && item.label}
    >
      {active && <ActiveMark className="section-tabs__mark" />}
      <span className={item.compactLabel && 'section-tabs__full'}>{item.label}</span>
      {item.compactLabel && <span className="section-tabs__short">{item.compactLabel}</span>}
    </NavLink>
  );
}
