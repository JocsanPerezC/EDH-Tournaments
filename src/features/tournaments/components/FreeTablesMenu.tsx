import { useState } from 'react';
import { ExternalLink, GalleryHorizontalEnd, Info, List, Projector } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import i18n from '@/i18n';
import { openAppTab } from '@/lib/appTab';
import { setTableCardsSetting, useTableCards } from '@/lib/appearance/tableCards';

/** «⋯» de Mesas: la vista pública, la pantalla grande, cartas o lista y cómo se arman. */
export function FreeTablesMenu({
  publicSlug,
  inPairs,
}: {
  publicSlug: string;
  /** Parejas fijas: cada mesa es de dos parejas. */
  inPairs: boolean;
}) {
  const cards = useTableCards();
  const [explaining, setExplaining] = useState(false);
  return (
    <>
      <ActionMenu
        label={i18n.t('app.freeTables.optionsOf')}
        actions={[
          {
            label: i18n.t('app.tournament.openPublicView'),
            icon: ExternalLink,
            onSelect: () => openAppTab(`/t/${publicSlug}`),
          },
          {
            label: i18n.t('app.public.screen'),
            icon: Projector,
            onSelect: () => openAppTab(`/t/${publicSlug}?view=screen`),
          },
          {
            label: i18n.t(cards ? 'app.tournament.viewAsList' : 'app.tournament.viewAsCards'),
            icon: cards ? List : GalleryHorizontalEnd,
            onSelect: () => setTableCardsSetting(!cards),
          },
          {
            label: i18n.t('app.freeTables.info.button'),
            icon: Info,
            onSelect: () => setExplaining(true),
          },
        ]}
      />
      {explaining && (
        <Modal
          title={i18n.t('app.freeTables.info.button')}
          description={i18n.t('app.freeTables.info.description')}
          onClose={() => setExplaining(false)}
        >
          <ul className="space-y-3 text-sm leading-6 text-muted-foreground">
            {(['suggest', 'free', 'number', 'points', 'finish'] as const).map((key) => (
              <li key={key}>
                {i18n.t(
                  inPairs && (key === 'suggest' || key === 'points')
                    ? `app.freeTables.pairs.${key}`
                    : `app.freeTables.info.${key}`,
                )}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end">
            <Button className={primary} onClick={() => setExplaining(false)}>
              {i18n.t('app.tournament.roundGenerationInfo.close')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
