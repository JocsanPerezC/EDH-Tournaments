import type { TFunction } from 'i18next';
import { companionLink } from '@/domain/companion';
import type { EventDraft } from '@/domain/events';
import { maxRounds } from '@/domain/tournamentLimits';
import { validateTournamentSetup, validRounds } from '@/domain/tournamentSetup';

export type EventInputName =
  | 'name'
  | 'price'
  | 'companionUrl'
  | 'venue'
  | 'address'
  | 'province'
  | 'canton'
  | 'plannedRounds'
  | 'maxPlayers'
  | 'maxTables'
  | 'target'
  | 'startsOn'
  | 'endsOn'
  | 'startTime';
export type EventDraftErrors = Partial<Record<EventInputName | 'weekdays' | 'venueId', string>>;

/** Qué campos del evento faltan o no son válidos, con el mensaje de cada uno. */
export function eventDraftErrors(
  draft: EventDraft,
  {
    t,
    today,
    minTarget,
    isNew,
    choosesVenue,
    hasVenue,
    savedRounds,
  }: {
    t: TFunction;
    today: string;
    minTarget: number;
    isNew: boolean;
    /** Se elige una sede guardada en vez de escribir el lugar. */
    choosesVenue: boolean;
    hasVenue: boolean;
    /** Rondas ya guardadas: se conservan aunque pasen del máximo de hoy. */
    savedRounds?: number;
  },
) {
  const errors: EventDraftErrors = {};
  const required = t('app.messages.required');
  for (const k of ['name', 'startsOn', 'startTime'] as const) {
    if (!draft[k].trim()) errors[k] = required;
  }
  if (companionLink(draft.companionUrl) === null) errors.companionUrl = t('app.companion.error');
  if (choosesVenue) {
    if (!hasVenue) errors.venueId = t('app.venues.required');
  } else {
    for (const key of ['venue', 'province', 'canton'] as const) {
      if (!draft[key].trim()) errors[key] = required;
    }
  }
  if (isNew && draft.startsOn && draft.startsOn < today)
    errors.startsOn = t('app.eventFields.past');
  if (draft.frequency !== 'monthly' && !draft.weekdays.length)
    errors.weekdays = t('app.eventFields.chooseDays');
  if (draft.endsOn !== null && (!draft.endsOn || draft.endsOn < draft.startsOn))
    errors.endsOn = t('app.eventFields.endError');
  const integer = (name: 'maxPlayers' | 'maxTables' | 'target', min: number, max: number) => {
    const value = draft[name];
    if (value !== null && (!Number.isInteger(value) || value < min || value > max))
      errors[name] = t('app.eventFields.range', { min, max });
  };
  if (!validRounds(draft.plannedRounds, savedRounds))
    errors.plannedRounds = t('app.eventFields.range', { min: 1, max: maxRounds });
  integer('maxPlayers', 3, 256);
  integer('maxTables', 1, 64);
  integer('target', minTarget, 500);
  const { maxPlayers: players, maxTables: tables, plannedRounds: rounds } = draft;
  const setup = validateTournamentSetup({ players, tables, rounds, savedRounds });
  if (!setup.valid && !errors.maxPlayers && !errors.maxTables) {
    if (setup.reason === 'fewPlayers')
      errors.maxTables = t('app.createTournament.tooFewPlayersForTables', {
        tables,
        minimum: tables * 3,
      });
    if (setup.reason === 'manyPlayers')
      errors.maxTables = t('app.createTournament.tooManyPlayersForTables', {
        tables,
        maximum: tables * 5,
        minimumTables: setup.minimumTables,
      });
  }
  return errors;
}
