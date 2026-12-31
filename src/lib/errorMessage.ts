import i18n from '@/i18n';

/**
 * Texto de un error para mostrarlo. Supabase devuelve objetos con `message` que no son
 * instancias de Error; sin esto su motivo real se perdía detrás del mensaje genérico.
 */
export function errorMessage(error: unknown, fallback: string) {
  // La sede dejó de estar disponible: la borraron o quitaron el permiso (guard_venue_use).
  if (error && typeof error === 'object' && 'message' in error && error.message === 'event_venue')
    return i18n.t('app.venues.invalid');
  if (error instanceof Error && error.message) return error.message;
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message
  )
    return error.message;
  return fallback;
}
