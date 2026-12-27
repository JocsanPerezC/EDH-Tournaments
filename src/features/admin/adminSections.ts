import {
  Activity,
  Bug,
  CalendarDays,
  Database,
  KeyRound,
  LayoutDashboard,
  MapPinned,
  MessageCircle,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AdminOverview } from '@/data/adminRepository';
import type { AdminSection } from '@/features/admin/components/AdminSectionNav';
import i18n from '@/i18n';

/** Secciones del menú de la consola, con cuántos elementos tiene cada una. */
export function adminSections(
  overview: AdminOverview | undefined,
  accountCount: number,
  isSuperAdmin: boolean,
): AdminSection[] {
  return [
    { id: 'overview', label: i18n.t('app.admin.tabs.overview'), icon: LayoutDashboard },
    {
      id: 'accounts',
      label: i18n.t('app.admin.tabs.accounts'),
      icon: Users,
      count: overview ? accountCount : undefined,
    },
    {
      id: 'tournaments',
      label: i18n.t('app.admin.tabs.tournaments'),
      icon: Trophy,
      count: overview?.tournaments.length,
    },
    {
      id: 'events',
      label: i18n.t('app.admin.tabs.events'),
      icon: CalendarDays,
      count: overview?.events?.length,
    },
    {
      id: 'venues',
      label: i18n.t('app.admin.tabs.venues'),
      icon: MapPinned,
      count: overview?.venues?.length,
    },
    {
      id: 'players',
      label: i18n.t('app.admin.tabs.players'),
      shortLabel: i18n.t('app.admin.tabsShort.players'),
      icon: UserCheck,
      count: overview?.activePlayerCount,
    },
    {
      id: 'details',
      label: i18n.t('app.admin.tabs.details'),
      shortLabel: i18n.t('app.admin.tabsShort.details'),
      icon: Database,
      count: overview?.tournaments.length,
    },
    { id: 'activity', label: i18n.t('app.admin.tabs.activity'), icon: Activity },
    ...(isSuperAdmin
      ? [
          {
            id: 'feedback' as const,
            label: i18n.t('app.admin.tabs.feedback'),
            icon: MessageCircle,
            count: overview?.feedback?.filter((item) => !item.resolved).length,
          },
          { id: 'access' as const, label: i18n.t('app.admin.tabs.access'), icon: KeyRound },
          {
            id: 'errors' as const,
            label: i18n.t('app.admin.tabs.errors'),
            icon: Bug,
            // Solo los pendientes: es lo que hay que mirar.
            count: overview?.errors?.filter((item) => !item.resolved).length,
          },
        ]
      : []),
  ];
}
