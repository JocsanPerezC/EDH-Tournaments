import { useTranslation } from 'react-i18next';
import { FormatSelect } from '@/components/tournament/FormatSelect';
import { HouseRulesFields } from '@/components/tournament/HouseRulesFields';
import { TournamentSizeFields } from '@/components/tournament/TournamentSizeFields';
import { editionName, type EventDraft } from '@/domain/events';
import type { EventDraftErrors } from '@/features/events/eventDraftErrors';
import type { EventFormTools } from '@/features/events/eventFormTools';
import { MoreOptions } from '@/components/ui/MoreOptions';
import { ImageField, type ImageChange } from '@/components/ui/ImageField';
import { EventRepeatFields } from '@/features/events/components/EventRepeatFields';

const visibility = ['public', 'unlisted', 'private'] as const;

/**
 * Lo que ya trae un valor razonable: página, repetición y reglas de cada torneo. Plegado, el
 * resumen dice con qué valores quedará el evento.
 */
export function EventMoreOptions({
  form,
  errors,
  open,
  onOpenChange,
  today,
  minTarget,
  canPublish,
  savedImage,
  image,
  onImageChange,
}: {
  form: EventFormTools;
  errors: EventDraftErrors;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: string;
  minTarget: number;
  canPublish: boolean;
  savedImage?: string;
  image?: ImageChange;
  onImageChange: (image?: ImageChange) => void;
}) {
  const { t, i18n } = useTranslation();
  const { draft, busy, patch, input } = form;
  const { tracksKills, tracksFirstBlood, tracksWinMethod, winMethods, maxBracket, ruleTags } =
    draft;
  const summary = [
    draft.format,
    t(`app.eventFields.${draft.frequency}`),
    t(`app.eventFields.${draft.visibility}`),
    `${t('app.createTournament.rounds')}: ${draft.plannedRounds}`,
    `${t('app.createTournament.maxPlayersShort')}: ${draft.maxPlayers}`,
  ].filter(Boolean);

  return (
    <MoreOptions
      className="event-more"
      summary={summary.join(' · ')}
      open={open}
      onOpenChange={onOpenChange}
    >
      <fieldset disabled={busy}>
        <legend>{t('app.eventFields.page')}</legend>
        <label>
          {t('app.eventFields.description')}
          <textarea
            className="app-field"
            rows={3}
            maxLength={2000}
            value={draft.information}
            onChange={(e) => patch({ information: e.target.value })}
          />
        </label>
        <ImageField
          label={t('app.eventFields.image')}
          saved={savedImage}
          value={image}
          onChange={onImageChange}
        />
        {input('companionUrl', t('app.companion.label'), {
          type: 'url',
          maxLength: 300,
          placeholder: 'https://magic.wizards.com/…',
        })}
        <label>
          {t('app.eventFields.visibility')}
          <select
            value={draft.visibility}
            className="app-field"
            onChange={(e) => patch({ visibility: e.target.value as EventDraft['visibility'] })}
          >
            {visibility.map((v) => (
              <option value={v} key={v}>
                {t(`app.eventFields.${v}`)}
              </option>
            ))}
          </select>
          <span className="venue-hint">{t(`app.eventFields.${draft.visibility}Hint`)}</span>
        </label>
      </fieldset>
      <EventRepeatFields form={form} minTarget={minTarget} />
      <fieldset disabled={busy}>
        <legend>{t('app.eventFields.tournament')}</legend>
        <label>
          {t('app.createTournament.format')}
          <FormatSelect
            className="app-field"
            name="event-format"
            initial={draft.format}
            onChange={(e) => patch({ format: e.target.value })}
          />
        </label>
        {canPublish && (
          <label>
            {t('app.events.naming')}
            <select
              className="app-field"
              name="event-naming"
              value={draft.naming ?? 'date'}
              onChange={(e) => patch({ naming: e.target.value as EventDraft['naming'] })}
            >
              {(['date', 'number', 'name'] as const).map((value) => (
                <option value={value} key={value}>
                  {t('app.events.names.' + value)}
                </option>
              ))}
            </select>
            <span className="venue-hint">
              {t('app.events.example', {
                name: editionName(
                  {
                    ...draft,
                    language: i18n.language.startsWith('en') ? 'en' : 'es',
                    name: draft.name.trim() || t('app.createTournament.namePlaceholder'),
                  },
                  draft.startsOn || today,
                  minTarget,
                ),
              })}
            </span>
          </label>
        )}
        <TournamentSizeFields
          value={{
            rounds: String(draft.plannedRounds || ''),
            maxPlayers: String(draft.maxPlayers || ''),
            maxTables: String(draft.maxTables || ''),
          }}
          error={errors.plannedRounds ?? errors.maxPlayers ?? errors.maxTables}
          onChange={({ rounds, maxPlayers, maxTables }) =>
            patch({
              plannedRounds: Number(rounds),
              maxPlayers: Number(maxPlayers),
              maxTables: Number(maxTables),
            })
          }
        />
        <HouseRulesFields
          value={{
            tracksKills,
            tracksFirstBlood,
            tracksWinMethod,
            winMethods,
            maxBracket,
            ruleTags,
          }}
          onChange={patch}
        />
      </fieldset>
    </MoreOptions>
  );
}
