import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CalendarPlus,
  Compass,
  Heart,
  ClipboardList,
  LayoutDashboard,
  MapPinned,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/state/AuthContext';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { eventNavigation } from '@/components/layout/eventNavigation';
import { ActionMenu, type MenuAction } from '@/components/ui/ActionMenu';

export type NavigationItem = {
  to: string;
  label: string;
  compactLabel?: string;
  icon: LucideIcon;
  /** La acción destacada del rol: una por menú. */
  accent?: boolean;
  /** Deja un espacio antes en el sidebar. */
  apart?: boolean;
  /** Otras rutas que también marcan esta opción como activa. */
  also?: string[];
  end?: boolean;
};

/** Opción que abre un menú en vez de llevar a una pantalla. */
export type NavigationMenu = Pick<NavigationItem, 'label' | 'icon' | 'accent'> & {
  actions: MenuAction[];
};

export type TournamentNavigation = {
  id: string;
  name: string;
};

/** El evento abierto; sin `name` mientras carga. */
export type EventNavigation = {
  id: string;
  name?: string;
};

/** Navegación propia de una pantalla (p. ej. las secciones de Administración). */
export type SidebarSections = {
  title: string;
  /** Contenido del sidebar de escritorio; `collapsed` indica si solo caben íconos. */
  render: (collapsed: boolean) => React.ReactNode;
  /** Barra inferior de celular (un `nav.app-mobile-nav`) que reemplaza la global. */
  renderMobile?: () => React.ReactNode;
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
  const location = useLocation();
  const inSection = item.also?.some((path) => location.pathname.startsWith(path));
  const pointsToCurrentAnchor =
    item.to.includes('#') && `${location.pathname}${location.hash}` === item.to;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={collapsed || compact ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        `app-sidebar__link${pointsToCurrentAnchor || inSection || (!item.to.includes('#') && isActive && !(item.to === '/dashboard' && location.hash)) ? ' is-active' : ''}${item.accent ? ' is-accent' : ''}${item.apart ? ' is-apart' : ''}${compact ? ' is-compact' : ''}`
      }
    >
      <item.icon aria-hidden="true" />
      <span aria-hidden={collapsed || undefined}>
        {compact ? (item.compactLabel ?? item.label) : item.label}
      </span>
    </NavLink>
  );
}

function NavigationMenuButton({
  item,
  compact = false,
  collapsed = false,
}: {
  item: NavigationMenu;
  compact?: boolean;
  collapsed?: boolean;
}) {
  return (
    <ActionMenu
      label={item.label}
      actions={item.actions}
      centered={compact}
      className={`app-sidebar__link${item.accent ? ' is-accent' : ''}${compact ? ' is-compact' : ''}`}
      trigger={
        // Contraído, el texto no se ve y el nombre lo da el ícono.
        collapsed ? (
          <item.icon role="img" aria-label={item.label} />
        ) : (
          <>
            <item.icon aria-hidden="true" />
            <span>{item.label}</span>
          </>
        )
      }
    />
  );
}

export function AuthenticatedShell({
  children,
  wide = false,
  immersive = false,
  tournament,
  event,
  sidebarSections,
}: {
  children: React.ReactNode;
  wide?: boolean;
  /** En celular oculta la barra inferior: la pantalla ocupa todo y trae su propio "Volver". */
  immersive?: boolean;
  tournament?: TournamentNavigation;
  event?: EventNavigation;
  /** Reemplaza la navegación global del sidebar y, si trae `renderMobile`, la de celular. */
  sidebarSections?: SidebarSections;
}) {
  const { t } = useTranslation();
  const { isAdmin, isPlayer } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const generalSettingsItem: NavigationItem = {
    to: '/configuracion',
    label: t('app.shell.settings'),
    compactLabel: t('app.shell.settingsShort'),
    icon: Settings,
  };
  const eventsItem: NavigationItem = {
    to: '/eventos',
    label: t(isPlayer ? 'app.events.explore' : 'app.events.mine'),
    compactLabel: t(isPlayer ? 'app.events.explore' : 'app.events.short'),
    icon: isPlayer ? Compass : CalendarDays,
    // Los eventos y sedes públicos se abren desde Explorar.
    also: isPlayer ? ['/e/', '/s/'] : undefined,
  };
  const create: NavigationMenu = {
    label: t('app.shell.create'),
    icon: Plus,
    accent: true,
    actions: [
      {
        label: t('app.shell.createTournament'),
        help: t('app.shell.createTournamentHelp'),
        icon: Trophy,
        to: '/tournaments/new',
      },
      {
        label: t('app.shell.createEvent'),
        help: t('app.shell.createEventHelp'),
        icon: CalendarPlus,
        to: '/eventos/nuevo',
      },
    ],
  };
  const globalItems: NavigationItem[] = isAdmin
    ? [
        {
          to: '/admin',
          label: t('app.shell.administration'),
          icon: ShieldCheck,
        },
        generalSettingsItem,
      ]
    : isPlayer
      ? [
          { to: '/dashboard', label: t('app.shell.home'), icon: LayoutDashboard, end: true },
          eventsItem,
          {
            to: '/unirse',
            label: t('app.shell.joinTournament'),
            compactLabel: t('app.shell.joinTournamentShort'),
            icon: Swords,
            accent: true,
          },
          { to: '/contador', label: t('app.shell.counter'), icon: Heart },
          generalSettingsItem,
        ]
      : [
          { to: '/dashboard', label: t('app.shell.home'), icon: LayoutDashboard, end: true },
          {
            to: '/dashboard/tournaments',
            label: t('app.shell.myTournaments'),
            compactLabel: t('app.shell.tournamentsShort'),
            icon: Trophy,
            also: ['/tournaments/new'],
          },
          eventsItem,
          {
            to: '/estadisticas',
            label: t('app.shell.statistics'),
            compactLabel: t('app.shell.statisticsShort'),
            icon: BarChart3,
            apart: true,
          },
          generalSettingsItem,
        ];

  const tournamentItems: NavigationItem[] = tournament
    ? [
        {
          to: isAdmin ? '/dashboard' : '/dashboard/tournaments',
          label: t('app.shell.backToTournaments'),
          icon: ArrowLeft,
        },
        {
          to: `/tournaments/${tournament.id}`,
          label: t('app.shell.overview'),
          icon: LayoutDashboard,
          end: true,
        },
        { to: `/tournaments/${tournament.id}/players`, label: t('app.shell.players'), icon: Users },
        {
          to: `/tournaments/${tournament.id}/rounds`,
          label: t('app.shell.rounds'),
          icon: ClipboardList,
        },
        {
          to: `/tournaments/${tournament.id}/standings`,
          label: t('app.shell.standings'),
          compactLabel: t('app.shell.standingsShort'),
          icon: Trophy,
        },
        {
          to: `/tournaments/${tournament.id}/statistics`,
          label: t('app.shell.statistics'),
          compactLabel: t('app.shell.statisticsShort'),
          icon: BarChart3,
        },
        {
          to: `/tournaments/${tournament.id}/settings`,
          label: t('app.shell.settingsShort'),
          icon: Settings,
        },
      ]
    : [];
  const eventItems = event ? eventNavigation(event.id) : [];
  // Dentro de un torneo o de un evento, la navegación es la suya.
  const inside = tournament ?? event;
  const insideLabel = t(
    tournament ? 'app.shell.tournamentNavigation' : 'app.shell.eventNavigation',
  );
  const sidebarItems = tournament
    ? tournamentItems
    : event
      ? eventItems
      : globalItems
          .filter((item) => item.to !== generalSettingsItem.to)
          .flatMap((item) =>
            item === eventsItem && !isPlayer
              ? [item, { to: '/sedes', label: t('app.venues.title'), icon: MapPinned }]
              : [item],
          );
  // Dentro de un torneo o de un evento, la primera opción es volver: en celular va arriba de la
  // página y la barra lleva solo las secciones.
  const [back, ...sections] = tournament ? tournamentItems : eventItems;
  // En celular, lo que no cabe en la barra está en el menú de la cuenta, su última opción.
  const mobileItems = inside
    ? sections
    : globalItems.filter((item) => item.to !== generalSettingsItem.to && !item.apart);
  // Quien organiza crea desde el centro de la barra en celular y desde arriba en el sidebar.
  const canCreate = !inside && !isAdmin && !isPlayer;
  const middle = canCreate ? Math.ceil(mobileItems.length / 2) : -1;

  return (
    <div
      className={`authenticated-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}${immersive ? ' is-immersive' : ''}`}
    >
      <aside className="app-sidebar">
        <div className="app-sidebar__header">
          <Link
            to={isAdmin ? '/admin' : '/dashboard'}
            className="app-sidebar__brand"
            aria-label="EDH Tournaments"
            title={sidebarCollapsed ? 'EDH Tournaments' : undefined}
          >
            <img src="/edh-tournaments-icon.svg" alt="" />
            <span aria-hidden={sidebarCollapsed || undefined}>
              EDH <b>Tournaments</b>
            </span>
          </Link>
          <button
            type="button"
            className="app-sidebar__toggle"
            aria-label={t(
              sidebarCollapsed ? 'app.shell.expandNavigation' : 'app.shell.collapseNavigation',
            )}
            aria-pressed={sidebarCollapsed}
            title={t(
              sidebarCollapsed ? 'app.shell.expandNavigation' : 'app.shell.collapseNavigation',
            )}
            onClick={() => setSidebarCollapsed((value) => !value)}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen aria-hidden="true" />
            ) : (
              <PanelLeftClose aria-hidden="true" />
            )}
          </button>
        </div>
        <div className="app-sidebar__nav-wrap">
          {inside && <p className="app-sidebar__context-name">{inside.name || '\u00a0'}</p>}
          {sidebarSections && !inside ? (
            <>
              <p className="app-sidebar__context-name">{sidebarSections.title}</p>
              {sidebarSections.render(sidebarCollapsed)}
            </>
          ) : (
            <nav
              aria-label={inside ? insideLabel : t('app.shell.navigation')}
              className="app-sidebar__nav"
            >
              {canCreate && <NavigationMenuButton item={create} collapsed={sidebarCollapsed} />}
              {sidebarItems.map((item) => (
                <NavigationLink item={item} collapsed={sidebarCollapsed} key={item.to} />
              ))}
            </nav>
          )}
        </div>
        <AccountMenu placement="sidebar" collapsed={sidebarCollapsed} />
      </aside>
      <div className="authenticated-shell__column">
        <main className={`authenticated-shell__main ${wide ? 'is-wide' : ''}`}>
          {back && (
            <Link to={back.to} className="public-scoreboard__back app-section-back">
              <back.icon size={16} aria-hidden="true" />
              {back.label}
            </Link>
          )}
          {children}
        </main>
      </div>
      <div className="app-mobile-account-wrap">
        {sidebarSections?.renderMobile && !inside ? (
          sidebarSections.renderMobile()
        ) : (
          <nav
            aria-label={inside ? insideLabel : t('app.shell.mobileNavigation')}
            className={`app-mobile-nav${tournament ? ' is-tournament-navigation' : ''}`}
          >
            {mobileItems.map((item, index) => (
              <Fragment key={item.to}>
                {index === middle && <NavigationMenuButton item={create} compact />}
                <NavigationLink item={item} compact />
              </Fragment>
            ))}
            {!inside && <AccountMenu placement="bar" />}
          </nav>
        )}
      </div>
    </div>
  );
}
