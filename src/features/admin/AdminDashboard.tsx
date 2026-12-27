import { useCallback, useEffect, useState } from 'react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useAuth } from '@/state/AuthContext';
import { deleteRemoteTournament } from '@/data/tournamentRepository';
import { loadAdminOverview, type AdminOverview, type AdminProfile } from '@/data/adminRepository';
import { deleteManagedUser, listManagedUsers, type ManagedUser } from '@/data/adminUsersRepository';
import { ShieldCheck } from 'lucide-react';
import { showToast } from '@/components/ui/toast';
import i18n from '@/i18n';

import { Layout } from '@/components/layout/Layout';
import { AdminDataInspector } from '@/features/admin/AdminDataInspector';
import { SuperAdminPlayerManagement } from '@/features/admin/SuperAdminPlayerManagement';
import { UserProfileModal } from '@/features/admin/UserProfileModal';
import {
  adminCache,
  adminCacheFor,
  refreshAdminTournaments,
  rememberAdmin,
  type AdminTab,
} from '@/features/admin/adminCache';
import { type TrendPeriod } from '@/features/admin/adminStats';
import { useAdminUrl } from '@/features/admin/useAdminUrl';
import {
  AdminMobileSectionNav,
  AdminSectionNav,
} from '@/features/admin/components/AdminSectionNav';
import { AdminHome } from '@/features/admin/components/AdminHome';
import { AdminActivity } from '@/features/admin/components/AdminActivity';
import { AdminEvents } from '@/features/admin/components/AdminEvents';
import { AdminVenues } from '@/features/admin/components/AdminVenues';
import { AdminFeedback } from '@/features/admin/components/AdminFeedback';
import { AdminErrors } from '@/features/admin/components/AdminErrors';
import { AdminAccess } from '@/features/admin/components/AdminAccess';
import { AdminAccountDetail } from '@/features/admin/components/AdminAccountDetail';
import { AdminAccountsSection } from '@/features/admin/components/AdminAccountsSection';
import { AdminTournamentsSection } from '@/features/admin/components/AdminTournamentsSection';
import { adminSections } from '@/features/admin/adminSections';

export function AdminDashboard() {
  const { user, isSuperAdmin } = useAuth();
  const cache = adminCacheFor(user?.id);
  const url = useAdminUrl();
  // Arranca con lo último cargado (si lo hay) y se actualiza en segundo plano.
  const [overview, setOverviewState] = useState<AdminOverview | undefined>(cache.overview);
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [deletingTournament, setDeletingTournament] = useState<string>();
  const [managedUsers, setManagedUsersState] = useState<ManagedUser[]>(cache.managedUsers ?? []);
  const [editingUser, setEditingUser] = useState<ManagedUser>();
  // Cambia con "Actualizar" o tras una acción: las secciones que cargan sus datos los vuelven a pedir.
  const [refreshToken, setRefreshToken] = useState(0);
  const setOverview = (value: AdminOverview) => {
    rememberAdmin('overview', value);
    setOverviewState(value);
  };
  const setManagedUsers = (value: ManagedUser[]) => {
    rememberAdmin('managedUsers', value);
    setManagedUsersState(value);
  };

  const refreshOverview = async () => {
    try {
      setOverview(await loadAdminOverview());
      setError(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : i18n.t('app.admin.loadOverviewFailed'));
    }
  };
  const refreshManagedUsers = async () => {
    try {
      setManagedUsers(await listManagedUsers());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : i18n.t('app.admin.loadProfilesFailed'));
    }
  };
  /** Todo lo que muestra la consola: resumen, cuentas, torneos completos y secciones con datos propios. */
  const refreshAll = async () => {
    setRefreshing(true);
    setRefreshToken((token) => token + 1);
    await Promise.all([
      refreshOverview(),
      isSuperAdmin ? refreshManagedUsers() : undefined,
      adminCache.tournaments ? refreshAdminTournaments().catch(() => undefined) : undefined,
    ]);
    setRefreshing(false);
  };

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- carga asíncrona: el estado cambia al llegar la respuesta.
    void refreshOverview();
  }, []);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- carga asíncrona: el estado cambia al llegar la respuesta.
    if (isSuperAdmin) void refreshManagedUsers();
  }, [isSuperAdmin]);

  const removeProfile = async (target: ManagedUser) => {
    if (!window.confirm(i18n.t('app.admin.deleteAccountConfirm', { name: target.displayName })))
      return;
    try {
      await deleteManagedUser(target.id);
      url.update({ cuenta: null });
      await refreshAll();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : i18n.t('app.admin.deleteAccountFailed'));
    }
  };
  const removeAdminTournament = async (target: AdminOverview['tournaments'][number]) => {
    if (!window.confirm(i18n.t('app.admin.deleteTournamentConfirm', { name: target.name }))) return;
    setDeletingTournament(target.id);
    try {
      await deleteRemoteTournament(target.id);
      await refreshAll();
      showToast(i18n.t('app.tournament.tournamentDeleted'));
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : i18n.t('app.admin.deleteTournamentFailed'),
      );
    } finally {
      setDeletingTournament(undefined);
    }
  };

  const managedUsersById = new Map(managedUsers.map((managed) => [managed.id, managed]));
  const openEditor = (profile: AdminProfile) => {
    const managed = managedUsersById.get(profile.id);
    if (!managed) return;
    url.update({ cuenta: null });
    // El apodo y la foto salen del perfil por si la función del servidor no los envía.
    setEditingUser({
      ...managed,
      nickname: managed.nickname || profile.nickname,
      avatarUrl: managed.avatarUrl ?? profile.avatarUrl ?? null,
    });
  };
  const openAccount = (id: string) => url.update({ cuenta: id }, true);
  const { update: updateUrl } = url;
  const closeAccount = useCallback(() => updateUrl({ cuenta: null }), [updateUrl]);

  // Secciones solo de superadministración: un admin que llega con el enlace ve Inicio.
  const section: AdminTab =
    ['access', 'errors', 'feedback'].includes(url.section) && !isSuperAdmin
      ? 'overview'
      : url.section;
  const search = url.get('q');
  const page = Number(url.get('pagina')) || 1;
  const profilesById = new Map(overview?.profiles.map((profile) => [profile.id, profile]));
  const playerCount =
    overview?.tournaments.reduce((total, tournament) => total + tournament.playerCount, 0) ?? 0;
  const accountProfiles =
    overview?.profiles.filter((profile) => isSuperAdmin || profile.role !== 'super_admin') ?? [];
  const adminCount = overview?.profiles.filter((profile) => profile.role === 'admin').length ?? 0;

  const sections = adminSections(overview, accountProfiles.length, isSuperAdmin);
  const sectionLabel = sections.find((item) => item.id === section)?.label;
  const detailProfile = profilesById.get(url.get('cuenta'));

  return (
    <Layout
      wide
      sidebarSections={{
        title: i18n.t('app.admin.title'),
        render: (collapsed) => (
          <AdminSectionNav
            sections={sections}
            active={section}
            onSelect={url.goTo}
            note={i18n.t('app.admin.description')}
            collapsed={collapsed}
          />
        ),
        renderMobile: () => (
          <AdminMobileSectionNav sections={sections} active={section} onSelect={url.goTo} />
        ),
      }}
    >
      <div className="admin-console">
        <header className="admin-masthead">
          <div className="min-w-0">
            <nav className="admin-breadcrumb" aria-label={i18n.t('app.admin.breadcrumbLabel')}>
              <ol>
                <li>{i18n.t('app.admin.title')}</li>
                <li aria-current="page">{sectionLabel}</li>
              </ol>
            </nav>
            <p className="admin-masthead__eyebrow">
              <ShieldCheck size={16} aria-hidden="true" />
              {i18n.t('app.admin.restrictedAccess')}
            </p>
            <h1>{sectionLabel}</h1>
            <p className="admin-masthead__summary">
              {overview
                ? [
                    i18n.t('app.admin.summary.tournaments', {
                      count: overview.tournaments.length,
                    }),
                    i18n.t('app.admin.summary.players', { count: playerCount }),
                    i18n.t('app.admin.summary.accounts', { count: accountProfiles.length }),
                  ].join(' · ')
                : !error && i18n.t('app.admin.loadingOverview')}
            </p>
          </div>
          <RefreshButton refreshing={refreshing} onClick={() => void refreshAll()} />
        </header>
        {error && <section className="app-inline-error mb-5">{error}</section>}
        {section === 'overview' && (
          <AdminHome
            overview={overview}
            accountCount={accountProfiles.length}
            adminCount={adminCount}
            isSuperAdmin={isSuperAdmin}
            period={url.get('periodo') === 'meses' ? 'month' : 'week'}
            onPeriod={(period: TrendPeriod) =>
              url.update({ periodo: period === 'month' ? 'meses' : null })
            }
            onOpenAccount={openAccount}
          />
        )}
        {overview && section === 'accounts' && (
          <AdminAccountsSection
            accountProfiles={accountProfiles}
            managedUsersById={managedUsersById}
            isSuperAdmin={isSuperAdmin}
            currentUserId={user?.id}
            url={url}
            onOpen={openAccount}
            onEdit={openEditor}
            onDelete={(managed) => void removeProfile(managed)}
          />
        )}
        {overview && section === 'tournaments' && (
          <AdminTournamentsSection
            overview={overview}
            profilesById={profilesById}
            isSuperAdmin={isSuperAdmin}
            deletingId={deletingTournament}
            url={url}
            onDelete={(tournament) => void removeAdminTournament(tournament)}
            onOpenOrganizer={openAccount}
          />
        )}
        {overview &&
          (section === 'events' || section === 'venues') &&
          !(section === 'events' ? overview.events : overview.venues) && (
            <section className="app-inline-error">{i18n.t('app.admin.notReady')}</section>
          )}
        {overview?.events && section === 'events' && (
          <AdminEvents
            events={overview.events}
            venues={overview.venues ?? []}
            tournaments={overview.tournaments}
            profilesById={profilesById}
            isSuperAdmin={isSuperAdmin}
            search={search}
            filter={url.get('estado')}
            sortValue={url.get('orden')}
            page={page}
            onChange={url.update}
            onOpenOrganizer={openAccount}
            onChanged={refreshAll}
          />
        )}
        {overview?.venues && section === 'venues' && (
          <AdminVenues
            venues={overview.venues}
            profilesById={profilesById}
            isSuperAdmin={isSuperAdmin}
            search={search}
            filter={url.get('visibilidad')}
            sortValue={url.get('orden')}
            page={page}
            onChange={url.update}
            onOpenOrganizer={openAccount}
            onChanged={refreshAll}
          />
        )}
        {/* Solo se montan al abrirlas: son las únicas que descargan los torneos completos. */}
        {overview && section === 'players' && (
          <SuperAdminPlayerManagement
            search={search}
            tournamentFilter={url.get('torneo')}
            sortValue={url.get('orden')}
            page={page}
            onChange={url.update}
          />
        )}
        {overview && section === 'details' && <AdminDataInspector />}
        {section === 'activity' && (
          <AdminActivity
            refreshToken={refreshToken}
            knownAccounts={new Set(profilesById.keys())}
            search={search}
            action={url.get('accion')}
            sortValue={url.get('orden')}
            page={page}
            onChange={url.update}
            onOpenAccount={openAccount}
          />
        )}
        {section === 'access' && (
          <AdminAccess
            refreshToken={refreshToken}
            days={Number(url.get('dias')) || 30}
            inactiveDays={Number(url.get('inactivos')) || 30}
            managedUsers={managedUsers}
            profilesById={profilesById}
            onChange={url.update}
            onOpenAccount={openAccount}
          />
        )}
        {overview && section === 'errors' && !overview.errors && (
          <section className="app-inline-error">{i18n.t('app.admin.errors.notReady')}</section>
        )}
        {overview?.errors && section === 'errors' && (
          <AdminErrors
            errors={overview.errors}
            profilesById={profilesById}
            search={search}
            filter={url.get('estado')}
            sortValue={url.get('orden')}
            page={page}
            onChange={url.update}
            onOpenAccount={openAccount}
            onChanged={refreshAll}
          />
        )}
        {overview && section === 'feedback' && !overview.feedback && (
          <section className="app-inline-error">{i18n.t('app.admin.feedback.notReady')}</section>
        )}
        {overview?.feedback && section === 'feedback' && (
          <AdminFeedback
            feedback={overview.feedback}
            profilesById={profilesById}
            search={search}
            filter={url.get('estado')}
            page={page}
            onChange={url.update}
            onOpenAccount={openAccount}
            onChanged={refreshAll}
          />
        )}
        {detailProfile && overview && (
          <AdminAccountDetail
            key={detailProfile.id}
            profile={detailProfile}
            managed={managedUsersById.get(detailProfile.id)}
            tournaments={overview.tournaments.filter(
              (tournament) => tournament.ownerId === detailProfile.id,
            )}
            isSuperAdmin={isSuperAdmin}
            isSelf={detailProfile.id === user?.id}
            refreshToken={refreshToken}
            onClose={closeAccount}
            onEdit={() => openEditor(detailProfile)}
            onDelete={() => {
              const managed = managedUsersById.get(detailProfile.id);
              if (managed) void removeProfile(managed);
            }}
            onChanged={() => void refreshAll()}
          />
        )}
        {editingUser && (
          <UserProfileModal
            user={editingUser}
            onClose={() => setEditingUser(undefined)}
            onSaved={() => {
              void refreshAll();
              setEditingUser(undefined);
            }}
          />
        )}
      </div>
    </Layout>
  );
}
