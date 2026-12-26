import { Timer } from 'lucide-react';
import { field } from '@/components/ui/classes';
import i18n from '@/i18n';

/**
 * Tiempo de la mesa. Casi siempre se anota solo al guardar: el campo aparece si el organizador lo
 * pide en las opciones de la mesa; si no, solo se muestra el tiempo ya anotado.
 */
export function PodTimeField({
  podId,
  savedTime,
  editing,
  error,
  onInput,
}: {
  podId: string;
  savedTime: string;
  editing: boolean;
  error: boolean;
  onInput: () => void;
}) {
  if (!editing && !error)
    return (
      <>
        <input type="hidden" name="tableTime" value={savedTime} />
        {savedTime && (
          <p className="pod-clock">
            <Timer size={15} aria-hidden />
            <span>
              {i18n.t('app.tournament.tableTime')}: <strong>{savedTime}</strong>
            </span>
          </p>
        )}
      </>
    );
  return (
    <div className="pod-clock">
      <label htmlFor={`table-time-${podId}`}>
        <Timer size={15} aria-hidden />
        {i18n.t('app.tournament.tableTime')}
      </label>
      <input
        id={`table-time-${podId}`}
        name="tableTime"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={editing}
        defaultValue={savedTime}
        placeholder={i18n.t('app.tournament.tableTimeFormat')}
        aria-invalid={error}
        aria-describedby={`table-time-help-${podId}`}
        onInput={onInput}
        className={`${field} pod-clock__input`}
      />
      <p
        id={`table-time-help-${podId}`}
        className={error ? 'app-field-error pod-clock__help' : 'pod-clock__help'}
      >
        {i18n.t(error ? 'app.tournament.tableTimeInvalid' : 'app.tournament.tableTimeHelp')}
      </p>
    </div>
  );
}
