import { type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, List, Map, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function changeTab(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  const { key } = event;
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
  event.preventDefault();
  const next =
    key === 'Home'
      ? tabs[0]
      : key === 'End'
        ? tabs[1]
        : tabs[0] === event.target
          ? tabs[1]
          : tabs[0];
  next.focus();
  next.click();
}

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
        <div role="tablist" aria-label={t('app.events.explore')} onKeyDown={changeTab}>
          {(
            [
              ['events', CalendarDays],
              ['venues', Store],
            ] as const
          ).map(([key, Icon]) => {
            const selected = view.venues === (key === 'venues');
            return (
              <button
                type="button"
                key={key}
                id={id + '-' + key}
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={id}
                onClick={() => toggle('tab', key === 'venues' ? key : '')}
              >
                <Icon size={18} aria-hidden />
                {t(key === 'venues' ? 'app.venues.directory' : 'app.events.short')}
              </button>
            );
          })}
        </div>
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
