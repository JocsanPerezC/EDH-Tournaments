import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, ExternalLink, Info, LoaderCircle, Share2, Trash2 } from 'lucide-react';
import { StandingsInfoDialog } from '@/components/tournament/StandingsInfo';
import { useStandingsImage } from '@/components/tournament/useStandingsImage';
import { ActionMenu, type MenuAction } from '@/components/ui/ActionMenu';
import { ShareImageDialog } from '@/components/ui/ShareImage';
import type { Standing, Tournament } from '@/domain/types';
import { useWinnersPhoto } from '@/features/tournaments/components/useWinnersPhoto';
import { openAppTab } from '@/lib/appTab';
import { IMAGE_TYPES } from '@/lib/useImageChoice';

/** Menú «⋯» de Clasificación: compartirla, la vista pública, cómo se ordena y la foto de los ganadores. */
export function StandingsActions({
  tournament,
  rows,
}: {
  tournament: Tournament;
  rows: Standing[];
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [sharing, setSharing] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const image = useStandingsImage(tournament, rows);
  const { hasPhoto, canAdd, busy, choose, remove } = useWinnersPhoto(tournament);
  const canPick = hasPhoto || (canAdd && rows.length > 0);

  const actions: MenuAction[] = [
    ...(image
      ? [
          {
            label: t('app.tournament.shareStandingsAction'),
            icon: Share2,
            onSelect: () => setSharing(true),
          },
        ]
      : []),
    ...(tournament.isPublic
      ? [
          {
            label: t('app.tournament.openPublicView'),
            icon: ExternalLink,
            onSelect: () => openAppTab(`/t/${tournament.publicSlug}?view=standings`),
          },
        ]
      : []),
    {
      label: t('app.tournament.standingsInfo.button'),
      icon: Info,
      onSelect: () => setExplaining(true),
    },
    ...(canPick
      ? [
          {
            label: t(
              hasPhoto ? 'app.tournament.winnersPhotoChange' : 'app.tournament.winnersPhotoAdd',
            ),
            help: t('app.tournament.winnersPhotoHelp'),
            icon: Camera,
            disabled: busy,
            onSelect: () => input.current?.click(),
          },
        ]
      : []),
    ...(hasPhoto
      ? [
          {
            label: t('app.tournament.winnersPhotoRemove'),
            icon: Trash2,
            danger: true,
            disabled: busy,
            onSelect: remove,
          },
        ]
      : []),
  ];

  return (
    <>
      <ActionMenu
        label={t('app.common.optionsFor', { name: t('app.tournament.standings') })}
        actions={actions}
        trigger={
          busy ? (
            <>
              <LoaderCircle aria-hidden size={18} className="action-feedback-button__loader" />
              <span className="sr-only">{t('app.common.loading')}</span>
            </>
          ) : undefined
        }
      />
      {canPick && (
        <input
          ref={input}
          type="file"
          hidden
          accept={IMAGE_TYPES}
          aria-label={t('app.tournament.winnersPhoto')}
          onChange={choose}
        />
      )}
      {explaining && (
        <StandingsInfoDialog rules={tournament} onClose={() => setExplaining(false)} />
      )}
      {image && sharing && <ShareImageDialog {...image} onClose={() => setSharing(false)} />}
    </>
  );
}
