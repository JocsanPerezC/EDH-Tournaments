import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, List, Map, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TabList } from '@/components/ui/TabList';

export function ExplorerViews({
  id,
  view,
}: {
  id: string;
  view: { hasDirectory: boolean; venues: boolean; map: boolean };
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  function toggle(key: 'tab' | 'view', value: string) {
    const search = new URLSearchParams(location.search);
    if (value) search.set(key, value);
    else search.delete(key);
    void navigate({ search: search.toString(), hash: location.hash }, { replace: true });
  }
  return (
    <div className="event-explorer__views">
      {view.hasDirectory && (
        <TabList
          id={id}
          label={t('app.events.explore')}
          value={view.venues ? 'venues' : 'events'}
          onChange={(key) => toggle('tab', key === 'venues' ? key : '')}
          tabs={[
            { key: 'events', label: t('app.events.short'), icon: CalendarDays },
            { key: 'venues', label: t('app.venues.directory'), icon: Store },
          ]}
        />
      )}
      <div role="group" aria-label={t('app.eventFields.view')}>
        {(
          [
            ['list', List],
            ['map', Map],
          ] as const
        ).map(([key, Icon]) => (
          <button
            type="button"
            key={key}
            aria-pressed={view.map === (key === 'map')}
            onClick={() => toggle('view', key === 'map' ? key : '')}
          >
            <Icon size={17} aria-hidden />
            {t('app.eventFields.' + key)}
          </button>
        ))}
      </div>
    </div>
  );
}
