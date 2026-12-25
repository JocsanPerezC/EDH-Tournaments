import { useId, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { resizeImage } from '@/lib/resizeImage';
import { useObjectUrl } from '@/lib/useObjectUrl';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 15 * 1024 * 1024;

/** `undefined` conserva la imagen guardada y `null` la quita. */
export type EventImage = Blob | null | undefined;

export function EventImageField({
  saved,
  value,
  onChange,
}: {
  saved?: string;
  value: EventImage;
  onChange: (value: EventImage) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [state, setState] = useState<'idle' | 'reading' | 'invalid'>('idle');
  const chosen = useObjectUrl(value ?? undefined);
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
    <div className="event-image-field" role="group" aria-labelledby={id + '-label'}>
      <span id={id + '-label'} className="event-image-field__label">
        {t('app.eventFields.image')}
      </span>
      {preview && <img src={preview} alt={t('app.eventFields.imagePreview')} />}
      <div className="events-actions">
        <label className="app-button app-button--secondary">
          <ImagePlus aria-hidden size={16} />
          {t(
            state === 'reading'
              ? 'app.common.loading'
              : preview
                ? 'app.eventFields.imageChange'
                : 'app.eventFields.imageAdd',
          )}
          <input
            type="file"
            accept={TYPES.join(',')}
            disabled={state === 'reading'}
            aria-invalid={state === 'invalid'}
            aria-describedby={id + '-help'}
            onChange={(event) => void choose(event)}
          />
        </label>
        {preview && (
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--danger"
            onClick={() => {
              setState('idle');
              onChange(saved ? null : undefined);
            }}
          >
            <X aria-hidden size={16} />
            {t('app.eventFields.imageRemove')}
          </Button>
        )}
      </div>
      {state === 'invalid' ? (
        <span id={id + '-help'} role="alert" className="app-field-error">
          {t('app.eventFields.imageInvalid')}
        </span>
      ) : (
        <span id={id + '-help'} className="venue-hint">
          {t('app.eventFields.imageHelp')}
        </span>
      )}
    </div>
  );
}
