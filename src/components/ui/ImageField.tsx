import { useId, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { resizeImage } from '@/lib/resizeImage';
import { useObjectUrl } from '@/lib/useObjectUrl';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 15 * 1024 * 1024;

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
  const [state, setState] = useState<'idle' | 'reading' | 'invalid'>('idle');
  const chosen = useObjectUrl(value ?? undefined);
  const waiting = busy || state === 'reading';
  const preview = value === undefined ? saved : chosen;

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setState('reading');
    try {
      if (!TYPES.includes(file.type) || file.size > MAX_BYTES) throw new Error('invalid');
      onChange(await resizeImage(file));
      setState('idle');
    } catch {
      setState('invalid');
    } finally {
      // Permite volver a elegir el mismo archivo.
      input.value = '';
    }
  }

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
            accept={TYPES.join(',')}
            disabled={waiting}
            aria-invalid={state === 'invalid'}
            aria-describedby={id + '-help'}
            onChange={(event) => void choose(event)}
          />
        </label>
        {preview && (
          <Button
            type="button"
            variant="outline"
            disabled={waiting}
            className="app-button app-button--danger"
            onClick={() => {
              setState('idle');
              onChange(saved ? null : undefined);
            }}
          >
            <X aria-hidden size={16} />
            {t('app.common.imageRemove')}
          </Button>
        )}
      </div>
      {state === 'invalid' ? (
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
