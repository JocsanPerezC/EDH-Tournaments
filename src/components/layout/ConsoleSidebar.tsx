import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AccountMenu } from '@/components/layout/AccountMenu';
import type { SidebarSections } from '@/components/layout/AuthenticatedShell';

/** Menú lateral de Administración, que tiene más secciones de las que caben arriba. */
export function ConsoleSidebar({
  sections,
  collapsed,
  onCollapse,
}: {
  sections: SidebarSections;
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
}) {
  const { t } = useTranslation();
  const toggle = t(collapsed ? 'app.shell.expandNavigation' : 'app.shell.collapseNavigation');
  return (
    <aside className="app-sidebar">
      <div className="app-sidebar__header">
        <Link
          to="/admin"
          className="app-sidebar__brand"
          aria-label="EDH Tournaments"
          title={collapsed ? 'EDH Tournaments' : undefined}
        >
          <img src="/edh-tournaments-icon.svg" alt="" />
          <span aria-hidden={collapsed || undefined}>
            EDH <b>Tournaments</b>
          </span>
        </Link>
        <button
          type="button"
          className="app-sidebar__toggle"
          aria-label={toggle}
          aria-pressed={collapsed}
          title={toggle}
          onClick={() => onCollapse(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
        </button>
      </div>
      <div className="app-sidebar__nav-wrap">
        <p className="app-sidebar__context-name">{sections.title}</p>
        {sections.render(collapsed)}
      </div>
      <AccountMenu placement="sidebar" collapsed={collapsed} />
    </aside>
  );
}
