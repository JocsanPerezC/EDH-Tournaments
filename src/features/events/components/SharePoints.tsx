import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ShareImage, type ShareTarget } from '@/components/ui/ShareImage';
import { pointsGrid, type eventStandings } from '@/domain/eventStandings';
import type { EventDetail } from '@/domain/events';
import { drawPointsImage } from '@/features/events/pointsImage';
import { publicAppUrl } from '@/lib/publicUrl';

type Props = {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  /** Solo si el evento se puede abrir desde un enlace. */
  link?: ShareTarget;
};

/** Imagen con la portada del evento y los puntos por fecha. */
export function SharePoints({ event, results, link }: Props) {
  const { t } = useTranslation();
  const { name, target, imageUrl } = event;
  const draw = useCallback(async () => {
    const { blob, coverFailed } = await drawPointsImage(
      pointsGrid(results, target),
      {
        name,
        date: (number) => t('app.events.dateShort', { number }),
        total: t('app.events.total'),
        recentDates: (count) => t('app.events.imageDates', { count }),
        more: (count) => t('app.common.imageMore', { count }),
        site: new URL(publicAppUrl('/')).host,
      },
      imageUrl,
    );
    return { blob, notice: coverFailed ? t('app.events.shareImageNoCover') : undefined };
  }, [results, target, name, imageUrl, t]);
  return (
    <ShareImage
      draw={draw}
      help={t('app.events.shareImageHelp')}
      alt={t('app.events.shareImageAlt', { name })}
      fileName={name}
      className="app-button app-button--secondary"
      link={
        link && {
          ...link,
          label: t('app.events.shareLink'),
          imageLabel: t('app.events.sharePoints'),
        }
      }
    />
  );
}
