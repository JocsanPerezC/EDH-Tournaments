import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import { useObjectUrl } from '@/lib/useObjectUrl';

type Props = {
  /** Dibuja la imagen. Debe ser estable (`useCallback`): si cambia, se vuelve a dibujar. */
  draw: () => Promise<{ blob: Blob; notice?: string }>;
  help: string;
  alt: string;
  /** Nombre del archivo, sin extensión; se le quitan tildes y símbolos. */
  fileName: string;
};

/** Botón que crea una imagen en el navegador para enviarla o guardarla. */
export function ShareImage(props: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        className="app-button app-button--primary app-button--icon"
        aria-label={t('app.common.shareImage')}
        title={t('app.common.shareImage')}
        onClick={() => setOpen(true)}
      >
        <Share2 size={18} aria-hidden="true" />
      </Button>
      {open && <ShareImageDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function ShareImageDialog({ draw, help, alt, fileName, onClose }: Props & { onClose: () => void }) {
  const { t } = useTranslation();
  const [image, setImage] = useState<Awaited<ReturnType<Props['draw']>>>();
  const [failed, setFailed] = useState(false);

  // Se dibuja al abrir: «Compartir» solo funciona si la imagen ya existe al tocar el botón.
  useEffect(() => {
    let active = true;
    draw()
      .then((drawn) => active && setImage(drawn))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [draw]);

  const preview = useObjectUrl(image?.blob);
  const file = useMemo(() => {
    const slug = fileName
      .normalize('NFD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLocaleLowerCase();
    return image && new File([image.blob], `${slug || 'edh'}.png`, { type: 'image/png' });
  }, [image, fileName]);
  // En Firefox de escritorio y algunos navegadores no se pueden compartir archivos.
  const canShare = file && navigator.canShare?.({ files: [file] });

  const share = async () => {
    try {
      await navigator.share({ files: [file!] });
    } catch (error) {
      // Cerrar el menú de compartir no es un error.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      showToast(t('app.common.shareImageFailed'), true);
    }
  };

  return (
    <Modal title={t('app.common.shareImage')} description={help} onClose={onClose}>
      <div className="share-image">
        {failed ? (
          <p className="app-inline-error" role="alert">
            {t('app.common.shareImageFailed')}
          </p>
        ) : image && preview && file ? (
          <>
            <img src={preview} alt={alt} />
            {image.notice && <p role="status">{image.notice}</p>}
            <div className="share-image__actions">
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
                className={`app-button app-button--icon app-button--${canShare ? 'secondary' : 'primary'}`}
              >
                <a
                  href={preview}
                  download={file.name}
                  aria-label={t('app.common.download')}
                  title={t('app.common.download')}
                >
                  <Download size={18} aria-hidden="true" />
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
