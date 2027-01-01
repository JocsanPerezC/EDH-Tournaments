import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShuffleLoader } from '@/components/feedback/ShuffleLoader';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { AppTopbar } from '@/components/layout/AppTopbar';
import { BackLink, type BackTarget } from '@/components/layout/BackLink';
import { ConsoleSidebar } from '@/components/layout/ConsoleSidebar';
import { NavigationLink } from '@/components/layout/NavigationLink';
import { NavigationMenuButton } from '@/components/layout/NavigationMenuButton';
import { useGlobalNavigation } from '@/components/layout/useGlobalNavigation';
import { PendingScreen, useScreenChange } from '@/components/layout/useScreenChange';
import { useAuth } from '@/state/AuthContext';

/** Navegación propia de una pantalla (p. ej. las secciones de Administración). */
export type SidebarSections = {
  title: string;
  /** Contenido del sidebar de escritorio; `collapsed` indica si solo caben íconos. */
  render: (collapsed: boolean) => React.ReactNode;
  /** Barra inferior de celular (un `nav.app-mobile-nav`) que reemplaza la global. */
  renderMobile?: () => React.ReactNode;
};

/** Menú de la app en celular: el mismo en todas las pantallas. Lo que no cabe está en la cuenta. */
function MobileBar() {
  const { t } = useTranslation();
  const { items, create } = useGlobalNavigation();
  const shown = items.filter((item) => !item.wideOnly);
  // Quien organiza crea desde el centro de la barra.
  const middle = create ? Math.ceil(shown.length / 2) : -1;
  return (
    <nav aria-label={t('app.shell.mobileNavigation')} className="app-mobile-nav">
      {shown.map((item, index) => (
        <Fragment key={item.to}>
          {create && index === middle && <NavigationMenuButton item={create} compact />}
          <NavigationLink item={item} compact />
        </Fragment>
      ))}
      <AccountMenu placement="bar" />
    </nav>
  );
}

/**
 * Marco con sesión: cabecera arriba (barra inferior en celular) y la pantalla. El menú no cambia al
 * entrar a un torneo o a un evento: sus secciones son pestañas de la página (`SectionTabs`).
 */
export function AuthenticatedShell({
  children,
  wide = false,
  immersive = false,
  inside,
  sidebarSections,
}: {
  children: React.ReactNode;
  wide?: boolean;
  /** En celular oculta la barra inferior: la pantalla ocupa todo y trae su propio "Volver". */
  immersive?: boolean;
  /** Dentro de un torneo o de un evento propio: pone el volver a su lista. */
  inside?: 'tournament' | 'event';
  /** Cambia la cabecera por un sidebar y, si trae `renderMobile`, la barra de celular. */
  sidebarSections?: SidebarSections;
}) {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const { main, pending, watch } = useScreenChange(immersive);

  const back: BackTarget | undefined =
    inside === 'tournament'
      ? isAdmin
        ? { to: '/dashboard', label: t('app.shell.home') }
        : { to: '/dashboard/tournaments', label: t('app.shell.myTournaments') }
      : inside && { to: '/eventos', label: t('app.events.mine') };

  return (
    <PendingScreen value={pending}>
      <div
        {...watch}
        className={`authenticated-shell${sidebarSections ? ' has-sidebar' : ''}${sidebarSections && collapsed ? ' is-sidebar-collapsed' : ''}${immersive ? ' is-immersive' : ''}`}
      >
        {sidebarSections ? (
          <ConsoleSidebar
            sections={sidebarSections}
            collapsed={collapsed}
            onCollapse={setCollapsed}
          />
        ) : (
          <AppTopbar />
        )}
        <div className="authenticated-shell__column">
          {pending && (
            <div className="authenticated-shell__wait">
              <ShuffleLoader />
            </div>
          )}
          <main
            ref={main}
            className={`authenticated-shell__main${wide ? ' is-wide' : ''}${pending ? ' is-leaving' : ''}`}
          >
            {back && (
              <div>
                <BackLink {...back} />
              </div>
            )}
            {children}
          </main>
        </div>
        <div className="app-mobile-account-wrap">
          {sidebarSections?.renderMobile ? sidebarSections.renderMobile() : <MobileBar />}
        </div>
      </div>
    </PendingScreen>
  );
}
