import { useId, useState } from 'react';
import { CircleAlert, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  automaticTableCount,
  validateTournamentSetup,
  validPlayerLimit,
  type TournamentSetupValidation,
} from '@/domain/tournamentSetup';
import type { PairsMode } from '@/domain/pairs';
import { maxRounds } from '@/domain/tournamentLimits';
import i18n from '@/i18n';

export type TournamentSize = { rounds: string; maxPlayers: string; maxTables: string };
type SizeField = keyof TournamentSize;

const limits: Record<SizeField, { min: number; max: number }> = {
  rounds: { min: 1, max: maxRounds },
  maxPlayers: { min: 3, max: 256 },
  maxTables: { min: 1, max: 64 },
};
const labels: Record<SizeField, string> = {
  rounds: 'rounds',
  maxPlayers: 'maxPlayersShort',
  maxTables: 'maxTablesShort',
};

function setupMessage(setup: TournamentSetupValidation, tables: number, players: number) {
  if (setup.valid) {
    const key = setup.low === setup.high ? 'tableSummaryEqual' : 'tableSummaryMixed';
    return i18n.t(`app.createTournament.${key}`, {
      count: tables,
      players,
      tables,
      low: setup.low,
      high: setup.high,
    });
  }
  if (setup.reason === 'limits') return i18n.t('app.createTournament.invalidLimits');
  if (setup.reason === 'fewPlayers')
    return i18n.t('app.createTournament.tooFewPlayersForTables', {
      tables,
      minimum: tables * 3,
    });
  return i18n.t('app.createTournament.tooManyPlayersForTables', {
    tables,
    maximum: tables * 5,
    minimumTables: setup.minimumTables,
  });
}

/**
 * Rondas y jugadores de un torneo. Las mesas se calculan solas a partir de los jugadores; quien
 * necesite otra cantidad la elige con «Cambiar mesas». Lo usan nuevo torneo, configuración y eventos.
 */
export function TournamentSizeFields({
  value,
  onChange,
  minimum,
  savedRounds,
  error,
  advisory = false,
  freeTables = false,
  pairs,
}: {
  value: TournamentSize;
  onChange: (next: TournamentSize) => void;
  /** Mínimos propios del torneo, p. ej. las rondas ya creadas. */
  minimum?: Partial<Record<SizeField, number>>;
  /** Rondas ya guardadas: se conservan aunque pasen del máximo de hoy. */
  savedRounds?: number;
  /** Mensaje de quien valida el formulario; tiene prioridad sobre el propio. */
  error?: string;
  /** Un reparto que no cuadra solo se avisa: no marca error (torneos ya creados). */
  advisory?: boolean;
  /** Mesas libres: solo se elige cuánta gente cabe. */
  freeTables?: boolean;
  /** Mesas libres de Dual Commander: solo cambia la explicación. */
  pairs?: PairsMode;
}) {
  const id = useId();
  const players = Number(value.maxPlayers);
  const tables = Number(value.maxTables);
  const [manualTables, setManualTables] = useState(tables !== automaticTableCount(players));
  const setup = validateTournamentSetup({
    rounds: Number(value.rounds),
    players,
    tables,
    savedRounds,
  });
  const valid = freeTables ? validPlayerLimit(players) : setup.valid;
  const invalid = Boolean(error) || (!valid && !advisory);
  const help = freeTables
    ? i18n.t(
        !valid
          ? 'app.freeTables.sizeInvalid'
          : pairs === 'fixed'
            ? 'app.freeTables.pairs.sizeHelp'
            : pairs
              ? 'app.freeTables.fours.sizeHelp'
              : 'app.freeTables.sizeHelp',
      )
    : setupMessage(setup, tables, players);

  const withTables = (next: TournamentSize): TournamentSize => ({
    ...next,
    maxTables: next.maxPlayers ? String(automaticTableCount(Number(next.maxPlayers))) : '',
  });
  function set(key: SizeField, raw: string) {
    const next = { ...value, [key]: raw.replace(/\D/g, '') };
    onChange(key === 'maxPlayers' && (freeTables || !manualTables) ? withTables(next) : next);
  }
  function step(key: SizeField, change: number) {
    const min = minimum?.[key] ?? limits[key].min;
    const next = Math.max(min, (Number(value[key]) || min) + change);
    // Un valor que ya pasaba del máximo no baja de golpe al pulsar «+».
    const max = Math.max(limits[key].max, min, Number(value[key]) || 0);
    set(key, String(change > 0 ? Math.min(max, next) : next));
  }

  const stepper = (key: SizeField) => {
    const label = i18n.t(`app.createTournament.${labels[key]}`);
    return (
      <div className="size-fields__stepper">
        <label htmlFor={`${id}-${key}`}>{label}</label>
        <div>
          <Button
            type="button"
            variant="outline"
            className="size-fields__button"
            onClick={() => step(key, -1)}
            aria-label={i18n.t('app.createTournament.decrease', { label })}
          >
            <Minus aria-hidden size={16} />
          </Button>
          <input
            id={`${id}-${key}`}
            name={key}
            value={value[key]}
            inputMode="numeric"
            pattern="[0-9]*"
            aria-invalid={invalid}
            aria-describedby={`${id}-help`}
            onChange={(event) => set(key, event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            className="size-fields__button"
            onClick={() => step(key, 1)}
            aria-label={i18n.t('app.createTournament.increase', { label })}
          >
            <Plus aria-hidden size={16} />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="size-fields">
      <div className="size-fields__steppers">
        {!freeTables && stepper('rounds')}
        {stepper('maxPlayers')}
        {!freeTables && manualTables && stepper('maxTables')}
      </div>
      <div className="size-fields__footer">
        <p id={`${id}-help`} className={invalid ? 'app-field-error' : undefined} aria-live="polite">
          {invalid && <CircleAlert aria-hidden size={16} />}
          {error ?? help}
        </p>
        {!freeTables && (
          <button
            type="button"
            className="size-fields__tables"
            onClick={() => {
              if (manualTables) onChange(withTables(value));
              setManualTables(!manualTables);
            }}
          >
            {i18n.t(`app.createTournament.${manualTables ? 'automaticTables' : 'changeTables'}`)}
          </button>
        )}
      </div>
    </div>
  );
}
