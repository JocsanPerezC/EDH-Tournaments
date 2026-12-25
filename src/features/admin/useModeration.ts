import { useState } from 'react';
import { showToast } from '@/components/ui/toast';
import i18n from '@/i18n';

/**
 * Acciones de moderación sobre una fila: la marca como ocupada, vuelve a cargar la consola y
 * avisa del resultado. `action` devuelve el mensaje de éxito.
 */
export function useModeration(onChanged: () => Promise<void>) {
  const [busyId, setBusyId] = useState<string>();
  const run = async (id: string, action: () => Promise<string>) => {
    setBusyId(id);
    try {
      const message = await action();
      await onChanged();
      showToast(message);
    } catch {
      showToast(i18n.t('app.admin.moderationFailed'), true);
    } finally {
      setBusyId(undefined);
    }
  };
  return { busyId, run };
}
