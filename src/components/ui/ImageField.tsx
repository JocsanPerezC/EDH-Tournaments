import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IMAGE_TYPES, useImageChoice } from '@/lib/useImageChoice';
import { useObjectUrl } from '@/lib/useObjectUrl';

/** `undefined` conserva la imagen guardada y `null` la quita. */
export type ImageChange = Blob | null | undefined;

/** Elegir, cambiar o quitar una imagen, con vista previa. */
export function ImageField({
  label,
  help,
  saved,
  value,
  busy = false,
  onChange,
}: {
  label: string;
  /** Aclaración propia de la pantalla, antes de los formatos aceptados. */
  help?: string;
  saved?: string;
  value: ImageChange;
  busy?: boolean;
  onChange: (value: ImageChange) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const { reading, invalid, choose, reset } = useImageChoice(onChange);
  const chosen = useObjectUrl(value ?? undefined);
  const waiting = busy || reading;
  const preview = value === undefined ? saved : chosen;

  return (
    <div className="image-field" role="group" aria-labelledby={id + '-label'}>
      <span id={id + '-label'} className="image-field__label">
        {label}
      </span>
      {preview && <img src={preview} alt={t('app.common.imagePreview')} />}
      <div className="events-actions">
        <label className="app-button app-button--secondary">
          <ImagePlus aria-hidden size={16} />
          {t(
            waiting
              ? 'app.common.loading'
              : preview
                ? 'app.common.imageChange'
                : 'app.common.imageAdd',
          )}
          <input
            type="file"
            accept={IMAGE_TYPES}
            disabled={waiting}
            aria-invalid={invalid}
            aria-describedby={id + '-help'}
            onChange={choose}
          />
        </label>
        {preview && (
          <Button
            type="button"
            variant="outline"
            disabled={waiting}
            className="app-button app-button--danger"
            onClick={() => {
              reset();
              onChange(saved ? null : undefined);
            }}
          >
            <X aria-hidden size={16} />
            {t('app.common.imageRemove')}
          </Button>
        )}
      </div>
      {invalid ? (
        <span id={id + '-help'} role="alert" className="app-field-error">
          {t('app.common.imageInvalid')}
        </span>
      ) : (
        <span id={id + '-help'} className="venue-hint">
          {help && help + ' '}
          {t('app.common.imageHelp')}
        </span>
      )}
    </div>
  );
}
