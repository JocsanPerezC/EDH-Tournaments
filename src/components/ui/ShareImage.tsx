import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Image, Link, Share2 } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { shareLink } from '@/components/ui/shareLink';
import { showToast } from '@/components/ui/toast';
import { useObjectUrl } from '@/lib/useObjectUrl';

type ImageProps = {
  /** Dibuja la imagen. Debe ser estable (`useCallback`): si cambia, se vuelve a dibujar. */
  draw: () => Promise<{ blob: Blob; notice?: string }>;
  help: string;
  alt: string;
  /** Nombre del archivo, sin extensión; se le quitan tildes y símbolos. */
  fileName: string;
};

/** El enlace de lo mismo que muestra la imagen. */
export type ShareTarget = { url: string; title: string };

type Props = ImageProps & {
  className?: string;
  /** Con un enlace, un solo botón pregunta qué se comparte: el enlace o la imagen. */
  link?: ShareTarget & { label: string; imageLabel: string };
};

/** Botón que crea una imagen en el navegador para enviarla o guardarla. */
export function ShareImage({
  className = 'app-button app-button--primary',
  link,
  ...image
}: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      {link ? (
        <ActionMenu
          label={t('app.common.share')}
          className={className + ' app-button--icon'}
          trigger={
            <>
              <Share2 size={18} aria-hidden="true" />
              <span className="sr-only">{t('app.common.share')}</span>
            </>
          }
          actions={[
            { label: link.label, icon: Link, onSelect: () => void shareLink(link.url, link.title) },
            { label: link.imageLabel, icon: Image, onSelect: () => setOpen(true) },
          ]}
        />
      ) : (
        <Button
          type="button"
          className={className + ' app-button--icon'}
          aria-label={t('app.common.shareImage')}
          title={t('app.common.shareImage')}
          onClick={() => setOpen(true)}
        >
          <Share2 size={18} aria-hidden="true" />
        </Button>
      )}
      {open && <ShareImageDialog {...image} onClose={() => setOpen(false)} />}
    </>
  );
}

/** La imagen y cómo enviarla o guardarla, para abrirla desde un botón o un menú. */
export function ShareImageDialog({
  draw,
  help,
  alt,
  fileName,
  onClose,
}: ImageProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const [image, setImage] = useState<Awaited<ReturnType<ImageProps['draw']>>>();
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
