import { ClipboardList, LayoutDashboard, Settings, Trophy, Users } from 'lucide-react';
import type { NavigationItem } from '@/components/layout/NavigationLink';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/** Secciones de un torneo para quien lo organiza. Sin rondas, la sección se llama «Mesas». */
export function tournamentNavigation({
  id,
  freeTables,
}: Pick<Tournament, 'id' | 'freeTables'>): NavigationItem[] {
  const base = `/tournaments/${id}`;
  return [
    { to: base, label: i18n.t('app.shell.overview'), icon: LayoutDashboard, end: true },
    { to: `${base}/players`, label: i18n.t('app.shell.players'), icon: Users },
    {
      to: `${base}/rounds`,
      label: i18n.t(freeTables ? 'app.freeTables.tables' : 'app.shell.rounds'),
      icon: ClipboardList,
    },
    {
      to: `${base}/standings`,
      label: i18n.t('app.shell.standings'),
      compactLabel: i18n.t('app.shell.standingsShort'),
      icon: Trophy,
    },
    { to: `${base}/settings`, label: i18n.t('app.shell.settings'), icon: Settings },
  ];
}
