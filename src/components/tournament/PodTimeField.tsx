import { Timer } from 'lucide-react';
import { field } from '@/components/ui/classes';
import i18n from '@/i18n';

/** Tiempo de la mesa: una línea con lo anotado o, si se quiere escribir a mano, el campo. */
export function PodTimeField({
  podId,
  savedTime,
  editing,
  error,
  helpId: timeHelpId,
  readOnly,
  onEdit,
  onInput,
}: {
  podId: string;
  savedTime: string;
  editing: boolean;
  error: boolean;
  /** Ayuda que ya está en la pantalla; sin ella se muestra la propia. */
  helpId?: string;
  readOnly: boolean;
  onEdit: () => void;
  onInput: () => void;
}) {
  if (editing || error)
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
          aria-describedby={[
            timeHelpId ?? `table-time-help-${podId}`,
            error ? `table-time-error-${podId}` : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onInput={() => onInput()}
          className={`${field} pod-clock__input`}
        />
        {!timeHelpId && (
          <p id={`table-time-help-${podId}`} className="pod-clock__help">
            {i18n.t('app.tournament.tableTimeHelp')}
          </p>
        )}
        {error && (
          <p id={`table-time-error-${podId}`} className="app-field-error pod-clock__help">
            {i18n.t('app.tournament.tableTimeInvalid')}
          </p>
        )}
      </div>
    );
  return (
    <p className="pod-clock">
      <input type="hidden" name="tableTime" value={savedTime} />
      <Timer size={15} aria-hidden />
      <span>
        {i18n.t('app.tournament.tableTime')}:{' '}
        <strong>{savedTime || i18n.t('app.tournament.tableTimeAuto')}</strong>
      </span>
      <button
        type="button"
        className="app-action-edit"
        disabled={readOnly}
        aria-label={i18n.t('app.tournament.tableTimeEdit')}
        onClick={() => onEdit()}
      >
        {i18n.t('app.common.edit')}
      </button>
    </p>
  );
}
