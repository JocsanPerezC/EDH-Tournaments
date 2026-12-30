import { Minus, Plus } from 'lucide-react';
import i18n from '@/i18n';

/** Un número de la mesa (puntos o kills): se escribe, o se cambia con − y +. */
export function PodStepper({
  kind,
  playerId,
  player,
  value,
  max,
  errorId,
  onChange,
}: {
  kind: 'points' | 'kills';
  playerId: string;
  /** Nombre de quien juega, para los nombres accesibles. */
  player: string;
  value: string;
  max?: number;
  /** Id del mensaje de error, si el número está mal. */
  errorId?: string;
  onChange: (value: string) => void;
}) {
  const number = Math.max(0, Math.floor(Number(value)) || 0);
  // Con el teclado ya suben y bajan las flechas del campo: los botones no suman paradas al Tab.
  const step = (Icon: typeof Plus, action: 'Less' | 'More', next: number, disabled: boolean) => (
    <button
      type="button"
      tabIndex={-1}
      disabled={disabled}
      aria-label={i18n.t(`app.tournament.${kind}${action}`, { player })}
      onClick={() => onChange(String(next))}
    >
      <Icon aria-hidden />
    </button>
  );
  return (
    <div className="pod-stepper">
      {step(Minus, 'Less', number - 1, number <= 0)}
      <label>
        <input
          name={`${kind}-${playerId}`}
          type="number"
          min="0"
          max={max}
          inputMode="numeric"
          value={value}
          aria-label={i18n.t(`app.tournament.${kind}For`, { player })}
          aria-invalid={Boolean(errorId)}
          aria-describedby={errorId}
          // El 0 inicial se reemplaza al escribir, sin borrarlo antes.
          onFocus={(event) => event.target.select()}
          onChange={(event) => onChange(event.target.value)}
        />
        <small aria-hidden>{i18n.t(`app.common.${kind}`)}</small>
      </label>
      {step(Plus, 'More', number + 1, max !== undefined && number >= max)}
    </div>
  );
}
