import { useState } from 'react';
import { FilterSelect } from '@/components/ui/FilterControls';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Bug,
  CalendarDays,
  Database,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Table,
  Trophy,
  UserCheck,
  Users,
  MapPinned,
  MessageCircle,
} from 'lucide-react';
import { AuthenticatedShell } from '@/components/layout/AuthenticatedShell';
import type { AdminTab } from '@/features/admin/adminCache';
import {
  AdminMobileSectionNav,
  AdminSectionNav,
  type AdminSection,
} from '@/features/admin/components/AdminSectionNav';
import { AdminHome } from '@/features/admin/components/AdminHome';
import { SuperAdminPlayerManagement } from '@/features/admin/SuperAdminPlayerManagement';
import { AdminSegmented, AdminToolbar } from '@/features/admin/components/AdminToolbar';
import type { ManagedUser } from '@/data/adminUsersRepository';
import { AdminAccountsTable } from '@/features/admin/components/AdminAccountsTable';
import { AdminEvents } from '@/features/admin/components/AdminEvents';
import { AdminFeedback } from '@/features/admin/components/AdminFeedback';
import { AdminErrors } from '@/features/admin/components/AdminErrors';
import { AdminVenues } from '@/features/admin/components/AdminVenues';
import { AdminTournamentsTable } from '@/features/admin/components/AdminTournamentsTable';
import { ScaledFrame, ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import { showcaseAdminOverview } from '@/features/showcase/fixtures/admin';
import { showcaseTournament } from '@/features/showcase/fixtures/tournaments';
import { noop } from '@/features/showcase/sections/noop';

export function AdminSection() {
  const { t } = useTranslation();
  const [section, setSection] = useState<AdminTab>('overview');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'activo' | 'finalizado'>('all');
  const [origin, setOrigin] = useState<'all' | 'event' | 'standalone'>('all');
  const [view, setView] = useState<'table' | 'cards'>('table');
  const [trendPeriod, setTrendPeriod] = useState<'week' | 'month'>('month');
  const [playerSearch, setPlayerSearch] = useState('');
  const [role, setRole] = useState<'all' | 'organizer' | 'player' | 'admin'>('all');
  const overview = showcaseAdminOverview;
  const adminSections: AdminSection[] = [
    { id: 'overview', label: t('app.admin.tabs.overview'), icon: LayoutDashboard },
    { id: 'accounts', label: t('app.admin.tabs.accounts'), icon: Users, count: 6 },
    { id: 'tournaments', label: t('app.admin.tabs.tournaments'), icon: Trophy, count: 5 },
    { id: 'events', label: t('app.admin.tabs.events'), icon: CalendarDays, count: 3 },
    { id: 'venues', label: t('app.admin.tabs.venues'), icon: MapPinned, count: 3 },
    {
      id: 'players',
      label: t('app.admin.tabs.players'),
      shortLabel: t('app.admin.tabsShort.players'),
      icon: UserCheck,
      count: 58,
    },
    {
      id: 'details',
      label: t('app.admin.tabs.details'),
      shortLabel: t('app.admin.tabsShort.details'),
      icon: Database,
    },
    { id: 'activity', label: t('app.admin.tabs.activity'), icon: Activity },
    { id: 'feedback', label: t('app.admin.tabs.feedback'), icon: MessageCircle, count: 2 },
    { id: 'access', label: t('app.admin.tabs.access'), icon: KeyRound },
    { id: 'errors', label: t('app.admin.tabs.errors'), icon: Bug, count: 2 },
  ];
  const profilesById = new Map(overview.profiles.map((profile) => [profile.id, profile]));
  const managedUsersById = new Map<string, ManagedUser>(
    overview.profiles.map((profile) => [
      profile.id,
      {
        ...profile,
        avatarUrl: profile.avatarUrl ?? null,
        email: `${profile.id}@example.com`,
        lastAccess: null,
      },
    ]),
  );
  const tournaments = overview.tournaments.filter(
    (tournament) =>
      (status === 'all' || tournament.status === status) &&
      (origin === 'all' || Boolean(tournament.eventId) === (origin === 'event')) &&
      tournament.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  const list = {
    isSuperAdmin: true,
    search: '',
    filter: '',
    sortValue: '',
    page: 1,
    onChange: noop,
    onOpenOrganizer: noop,
    onChanged: async () => undefined,
  };
  const tournamentsTable = (view: 'table' | 'cards') => (
    <div className="app-panel admin-panel">
      <AdminTournamentsTable
        tournaments={tournaments}
        profilesById={profilesById}
        isSuperAdmin
        onDelete={noop}
        view={view}
        sort={{ key: 'fecha', direction: 'desc' }}
        onSort={noop}
        maxPlayers={22}
        onOpenOrganizer={noop}
        eventsById={new Map(overview.events?.map((event) => [event.id, event]))}
      />
    </div>
  );
  return (
    <ShowcaseSection
      id="admin"
      titleKey="app.showcase.admin"
      sources={[
        'AdminDashboard · src/features/admin/AdminDashboard.tsx',
        'src/features/admin/components/*.tsx',
      ]}
    >
      <Variant label="AuthenticatedShell · sidebarSections · AdminSectionNav · AdminHome">
        <ScaledFrame height={1500} scale={0.6}>
          <ShowcaseAuthProvider>
            <AuthenticatedShell
              wide
              sidebarSections={{
                title: t('app.admin.title'),
                render: (collapsed) => (
                  <AdminSectionNav
                    sections={adminSections}
                    active={section}
                    onSelect={setSection}
                    note={t('app.admin.description')}
                    collapsed={collapsed}
                  />
                ),
                renderMobile: () => (
                  <AdminMobileSectionNav
                    sections={adminSections}
                    active={section}
                    onSelect={setSection}
                  />
                ),
              }}
            >
              <div className="admin-console">
                <AdminHome
                  overview={overview}
                  accountCount={7}
                  adminCount={1}
                  isSuperAdmin
                  period={trendPeriod}
                  onPeriod={setTrendPeriod}
                  onOpenAccount={noop}
                />
              </div>
            </AuthenticatedShell>
          </ShowcaseAuthProvider>
        </ScaledFrame>
      </Variant>
      <Variant label={`AdminMobileSectionNav (${t('app.showcase.mobile')})`}>
        <ScaledFrame width={390} height={140} scale={0.9}>
          <AdminMobileSectionNav sections={adminSections} active={section} onSelect={setSection} />
        </ScaledFrame>
      </Variant>
      <Variant label="AdminToolbar · AdminSegmented · FilterSelect">
        <div className="app-panel admin-panel">
          <AdminToolbar
            search={search}
            onSearch={setSearch}
            searchLabel={t('app.admin.tournaments.search')}
            total={t('app.admin.shownOfTotal', { shown: tournaments.length, total: 5 })}
            actions={
              <>
                <AdminSegmented
                  label={t('app.admin.view.label')}
                  value={view}
                  onChange={setView}
                  options={[
                    { value: 'table', label: t('app.admin.view.table'), icon: Table },
                    { value: 'cards', label: t('app.admin.view.cards'), icon: LayoutGrid },
                  ]}
                />
                <FilterSelect
                  label={t('app.admin.filters.origin')}
                  value={origin}
                  onChange={setOrigin}
                  options={[
                    { value: 'all', label: t('app.admin.filters.anyOrigin'), count: 5 },
                    { value: 'event', label: t('app.admin.filters.fromEvent'), count: 2 },
                    { value: 'standalone', label: t('app.admin.filters.standalone'), count: 3 },
                  ]}
                />
                <FilterSelect
                  label={t('app.admin.filters.status')}
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: 'all', label: t('app.admin.filters.all'), count: 5 },
                    { value: 'activo', label: t('app.admin.filters.active'), count: 2 },
                    { value: 'finalizado', label: t('app.admin.filters.finished'), count: 3 },
                  ]}
                />
              </>
            }
          />
        </div>
      </Variant>
      <Variant label="AdminToolbar · FilterSelect">
        <div className="app-panel admin-panel">
          <AdminToolbar
            search=""
            onSearch={noop}
            searchLabel={t('app.admin.accounts.search')}
            total={t('app.admin.total', { count: 6 })}
            actions={
              <FilterSelect
                label={t('app.admin.filters.role')}
                value={role}
                onChange={setRole}
                options={[
                  { value: 'all', label: t('app.admin.filters.all'), count: 6 },
                  { value: 'organizer', label: t('app.admin.filters.organizers'), count: 3 },
                  { value: 'player', label: t('app.admin.filters.players'), count: 2 },
                  { value: 'admin', label: t('app.admin.filters.admins'), count: 1 },
                ]}
              />
            }
          />
        </div>
      </Variant>
      <Variant label={`AdminTournamentsTable · ${t('app.admin.view.table')}`}>
        {tournamentsTable('table')}
      </Variant>
      <Variant label={`AdminTournamentsTable · ${t('app.admin.view.cards')}`}>
        {tournamentsTable('cards')}
      </Variant>
      <Variant label="AdminEvents">
        <AdminEvents
          events={overview.events ?? []}
          venues={overview.venues ?? []}
          tournaments={overview.tournaments}
          profilesById={profilesById}
          {...list}
        />
      </Variant>
      <Variant label="AdminVenues">
        <AdminVenues venues={overview.venues ?? []} profilesById={profilesById} {...list} />
      </Variant>
      <Variant label="AdminFeedback">
        <AdminFeedback
          feedback={overview.feedback ?? []}
          profilesById={profilesById}
          search=""
          filter=""
          page={1}
          onChange={noop}
          onOpenAccount={noop}
          onChanged={async () => undefined}
        />
      </Variant>
      <Variant label="AdminErrors">
        <AdminErrors
          errors={overview.errors ?? []}
          profilesById={profilesById}
          search=""
          filter=""
          sortValue=""
          page={1}
          onChange={noop}
          onOpenAccount={noop}
          onChanged={async () => undefined}
        />
      </Variant>
      <Variant label="SuperAdminPlayerManagement">
        <ShowcaseAuthProvider superAdmin>
          <SuperAdminPlayerManagement
            search={playerSearch}
            tournamentFilter=""
            sortValue=""
            page={1}
            onChange={(changes) => {
              if (typeof changes.q === 'string') setPlayerSearch(changes.q);
            }}
            preview={[
              {
                ...showcaseTournament,
                // Un jugador vinculado a una cuenta, para ver su etiqueta y "Editar" desactivado.
                players: showcaseTournament.players.map((player, index) =>
                  index === 0 ? { ...player, profileId: 'acc-1' } : player,
                ),
              },
            ]}
          />
        </ShowcaseAuthProvider>
      </Variant>
      <Variant label="AdminAccountsTable">
        <div className="app-panel admin-panel">
          <AdminAccountsTable
            profiles={overview.profiles}
            managedUsersById={managedUsersById}
            isSuperAdmin
            sort={{ key: 'registro', direction: 'desc' }}
            onSort={noop}
            onOpen={noop}
            onEdit={noop}
            onDelete={noop}
          />
        </div>
      </Variant>
    </ShowcaseSection>
  );
}
