import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import { pointsGrid, type eventStandings } from '@/domain/eventStandings';
import type { EventDetail } from '@/domain/events';
import { drawPointsImage } from '@/features/events/pointsImage';
import { publicAppUrl } from '@/lib/publicUrl';
import { useObjectUrl } from '@/lib/useObjectUrl';

type Props = { event: EventDetail; results: ReturnType<typeof eventStandings> };

/** Crea una imagen con la portada del evento y los puntos por fecha, para enviarla o guardarla. */
export function SharePoints(props: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--secondary app-button--icon"
        aria-label={t('app.events.shareImage')}
        title={t('app.events.shareImage')}
        onClick={() => setOpen(true)}
      >
        <Share2 size={18} aria-hidden="true" />
      </Button>
      {open && <SharePointsDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function SharePointsDialog({ event, results, onClose }: Props & { onClose: () => void }) {
  const { t } = useTranslation();
  const [image, setImage] = useState<Awaited<ReturnType<typeof drawPointsImage>>>();
  const [failed, setFailed] = useState(false);
  const { name, target, imageUrl } = event;

  // Se dibuja al abrir: «Compartir» solo funciona si la imagen ya existe al tocar el botón.
  useEffect(() => {
    let active = true;
    drawPointsImage(
      pointsGrid(results, target),
      {
        name,
        date: (number) => t('app.events.dateShort', { number }),
        total: t('app.events.total'),
        recentDates: (count) => t('app.events.imageDates', { count }),
        more: (count) => t('app.events.imageMore', { count }),
        site: new URL(publicAppUrl('/')).host,
      },
      imageUrl,
    )
      .then((drawn) => active && setImage(drawn))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [results, target, name, imageUrl, t]);

  const preview = useObjectUrl(image?.blob);
  const file = useMemo(() => {
    const slug = name
      .normalize('NFD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLocaleLowerCase();
    return image && new File([image.blob], `${slug || 'evento'}.png`, { type: 'image/png' });
  }, [image, name]);
  // En Firefox de escritorio y algunos navegadores no se pueden compartir archivos.
  const canShare = file && navigator.canShare?.({ files: [file] });

  const share = async () => {
    try {
      await navigator.share({ files: [file!] });
    } catch (error) {
      // Cerrar el menú de compartir no es un error.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      showToast(t('app.events.shareImageFailed'), true);
    }
  };

  return (
    <Modal
      title={t('app.events.shareImage')}
      description={t('app.events.shareImageHelp')}
      onClose={onClose}
    >
      <div className="share-points">
        {failed ? (
          <p className="app-inline-error" role="alert">
            {t('app.events.shareImageFailed')}
          </p>
        ) : image && preview && file ? (
          <>
            <img src={preview} alt={t('app.events.shareImageAlt', { name })} />
            {image.coverFailed && <p role="status">{t('app.events.shareImageNoCover')}</p>}
            <div className="events-actions">
              {canShare && (
                <Button
                  type="button"
                  className="app-button app-button--primary app-button--icon"
                  aria-label={t('app.common.share')}
                  title={t('app.common.share')}
                  onClick={() => void share()}
                >
                  <Share2 size={18} aria-hidden="true" />
                </Button>
              )}
              <Button
                asChild
                variant="outline"
                className={`app-button app-button--${canShare ? 'secondary' : 'primary'}`}
              >
                <a href={preview} download={file.name}>
                  <Download size={16} aria-hidden="true" />
                  {t('app.events.download')}
                </a>
              </Button>
            </div>
          </>
        ) : (
          <p role="status">{t('app.common.loading')}</p>
        )}
      </div>
    </Modal>
  );
}
