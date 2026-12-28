import { useState, type ChangeEvent } from 'react';
import { resizeImage } from '@/lib/resizeImage';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 15 * 1024 * 1024;

/** Lo que va en `accept` del campo de archivo. */
export const IMAGE_TYPES = TYPES.join(',');

/** Lee la imagen elegida en un campo de archivo: la valida y la entrega ya reducida. */
export function useImageChoice(onChoose: (image: Blob) => void, onInvalid?: () => void) {
  const [state, setState] = useState<'idle' | 'reading' | 'invalid'>('idle');

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setState('reading');
    try {
      if (!TYPES.includes(file.type) || file.size > MAX_BYTES) throw new Error('invalid');
      onChoose(await resizeImage(file));
      setState('idle');
    } catch {
      setState('invalid');
      onInvalid?.();
    } finally {
      // Permite volver a elegir el mismo archivo.
      input.value = '';
    }
  }

  return {
    reading: state === 'reading',
    invalid: state === 'invalid',
    choose: (event: ChangeEvent<HTMLInputElement>) => void choose(event),
    reset: () => setState('idle'),
  };
}
