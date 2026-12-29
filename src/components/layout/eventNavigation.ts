import { CalendarDays, LayoutDashboard, BarChart3, Settings, Trophy } from 'lucide-react';
import type { NavigationItem } from '@/components/layout/AuthenticatedShell';
import i18n from '@/i18n';

/** Secciones de un evento para quien lo organiza: el sidebar, la barra de celular y la demo. */
export function eventNavigation(id: string): NavigationItem[] {
  const base = `/eventos/${id}`;
  return [
    { to: base, label: i18n.t('app.shell.overview'), icon: LayoutDashboard, end: true },
    { to: `${base}/fechas`, label: i18n.t('app.events.dates'), icon: CalendarDays },
    {
      to: `${base}/clasificacion`,
      label: i18n.t('app.shell.standings'),
      compactLabel: i18n.t('app.shell.standingsShort'),
      icon: Trophy,
    },
    {
      to: `${base}/estadisticas`,
      label: i18n.t('app.shell.statistics'),
      compactLabel: i18n.t('app.shell.statisticsShort'),
      icon: BarChart3,
    },
    {
      to: `${base}/configuracion`,
      label: i18n.t('app.shell.settings'),
      compactLabel: i18n.t('app.shell.settingsShort'),
      icon: Settings,
      also: [`${base}/editar`],
    },
  ];
}
