import { ActionMenu } from '@/components/ui/ActionMenu';
import type { NavigationMenu } from '@/components/layout/useGlobalNavigation';

/** «Crear»: se ve como un enlace del menú, pero abre sus opciones. */
export function NavigationMenuButton({
  item,
  compact = false,
}: {
  item: NavigationMenu;
  compact?: boolean;
}) {
  return (
    <ActionMenu
      label={item.label}
      actions={item.actions}
      centered={compact}
      className={`app-sidebar__link${item.accent ? ' is-accent' : ''}${compact ? ' is-compact' : ''}`}
      trigger={
        <>
          <item.icon aria-hidden="true" />
          <span>{item.label}</span>
        </>
      }
    />
  );
}
