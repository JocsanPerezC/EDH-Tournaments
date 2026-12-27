import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, Store, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TabList } from '@/components/ui/TabList';

export type ExplorerTab = 'events' | 'tournaments' | 'venues';

const icons = { events: CalendarDays, tournaments: Trophy, venues: Store };
const labels = {
  events: 'app.events.short',
  tournaments: 'app.shell.tournamentsShort',
  venues: 'app.venues.directory',
};

/** Qué se busca en Explorar, si hay más de una cosa. La pestaña queda en la dirección. */
export function ExplorerViews({
  id,
  tabs,
  tab,
}: {
  id: string;
  tabs: ExplorerTab[];
  tab: ExplorerTab;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  if (tabs.length < 2) return null;
  const select = (key: string) => {
    const search = new URLSearchParams(location.search);
    if (key === 'events') search.delete('tab');
    else search.set('tab', key);
    void navigate({ search: search.toString(), hash: location.hash }, { replace: true });
  };
  return (
    <TabList
      id={id}
      label={t('app.events.explore')}
      value={tab}
      onChange={select}
      tabs={tabs.map((key) => ({ key, label: t(labels[key]), icon: icons[key] }))}
    />
  );
}
