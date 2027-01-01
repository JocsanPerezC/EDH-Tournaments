import {
  CalendarDays,
  CalendarPlus,
  Compass,
  Heart,
  LayoutDashboard,
  MapPinned,
  Plus,
  ShieldCheck,
  Swords,
  Trophy,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { NavigationItem } from '@/components/layout/NavigationLink';
import type { MenuAction } from '@/components/ui/ActionMenu';
import { useAuth } from '@/state/AuthContext';
import { usePendingRequests } from '@/state/pendingRequests';

/** Opción que abre un menú en vez de llevar a una pantalla. */
export type NavigationMenu = Pick<NavigationItem, 'label' | 'icon' | 'accent'> & {
  actions: MenuAction[];
};

/**
 * El menú de la app según el rol: el mismo en todas las pantallas, también dentro de un torneo o
 * de un evento. `create` es de quien organiza; Ajustes va en el menú de la cuenta.
 */
export function useGlobalNavigation(): { items: NavigationItem[]; create?: NavigationMenu } {
  const { t } = useTranslation();
  const { isAdmin, isPlayer } = useAuth();
  const requests = usePendingRequests();
  const home: NavigationItem = {
    to: '/dashboard',
    label: t('app.shell.home'),
    icon: LayoutDashboard,
    end: true,
  };

  if (isAdmin)
    return {
      items: [
        {
          to: '/admin',
          label: t('app.shell.administration'),
          icon: ShieldCheck,
          also: ['/tournaments/'],
        },
      ],
    };
  if (isPlayer)
    return {
      items: [
        home,
        {
          to: '/eventos',
          label: t('app.events.explore'),
          icon: Compass,
          // Los eventos y sedes públicos se abren desde Explorar.
          also: ['/eventos/', '/e/', '/s/'],
        },
        {
          to: '/unirse',
          label: t('app.shell.joinTournament'),
          compactLabel: t('app.shell.joinTournamentShort'),
          icon: Swords,
          accent: true,
        },
        { to: '/contador', label: t('app.shell.counter'), icon: Heart },
      ],
    };
  return {
    items: [
      home,
      {
        to: '/dashboard/tournaments',
        label: t('app.shell.myTournaments'),
        compactLabel: t('app.shell.tournamentsShort'),
        icon: Trophy,
        also: ['/tournaments/'],
      },
      {
        to: '/eventos',
        label: t('app.events.mine'),
        compactLabel: t('app.events.short'),
        icon: CalendarDays,
        also: ['/eventos/'],
      },
      {
        to: '/sedes',
        label: t('app.venues.title'),
        icon: MapPinned,
        wideOnly: true,
        also: ['/s/'],
        pending: { count: requests, label: t('app.venues.sharing.pending') },
      },
    ],
    create: {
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
    },
  };
}
