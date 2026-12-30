import { GalleryHorizontalEnd, List } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { setTableCardsSetting, useTableCards } from '@/lib/appearance/tableCards';

/** Cambia las mesas entre cartas y lista. */
export function TableViewButton() {
  const { t } = useTranslation();
  const cards = useTableCards();
  const otherView = t(cards ? 'app.tournament.viewAsList' : 'app.tournament.viewAsCards');
  const Icon = cards ? List : GalleryHorizontalEnd;
  return (
    <Button
      type="button"
      variant="outline"
      className="app-button app-button--secondary table-view-button"
      onClick={() => setTableCardsSetting(!cards)}
    >
      <Icon size={18} aria-hidden="true" />
      {otherView}
    </Button>
  );
}
