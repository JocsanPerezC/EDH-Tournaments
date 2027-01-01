import { useTranslation } from 'react-i18next';
import { FormatSelect } from '@/components/tournament/FormatSelect';
import { HouseRulesFields } from '@/components/tournament/HouseRulesFields';
import { TournamentSizeFields } from '@/components/tournament/TournamentSizeFields';
import { editionName } from '@/domain/events';
import { cleanTieBreakers } from '@/domain/tieBreakers';
import type { EventDraftErrors } from '@/features/events/eventDraftErrors';
import type { EventFormTools } from '@/features/events/eventFormTools';
import { MoreOptions } from '@/components/ui/MoreOptions';
import { Select } from '@/components/ui/Select';
import { VisibilityChoice } from '@/components/ui/VisibilityChoice';
import { ImageField, type ImageChange } from '@/components/ui/ImageField';
import { EventRepeatFields } from '@/features/events/components/EventRepeatFields';

const visibility = ['private', 'unlisted', 'public'] as const;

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
  savedRounds,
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
  savedRounds?: number;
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
        <VisibilityChoice
          legend={t('app.eventFields.visibility')}
          options={visibility.map((value) => ({ value, label: t(`app.eventFields.${value}`) }))}
          value={draft.visibility}
          hint={t(`app.eventFields.${draft.visibility}Hint`)}
          onChange={(value) => patch({ visibility: value })}
        />
      </fieldset>
      <EventRepeatFields form={form} minTarget={minTarget} />
      <fieldset disabled={busy}>
        <legend>{t('app.eventFields.tournament')}</legend>
        <div className="event-form__grid form-pairs">
          <label>
            {t('app.createTournament.format')}
            <FormatSelect
              name="event-format"
              initial={draft.format}
              onChange={(format) => patch({ format })}
            />
          </label>
          {canPublish && (
            <label>
              {t('app.events.naming')}
              <Select
                name="event-naming"
                label={t('app.events.naming')}
                options={(['date', 'number', 'name'] as const).map((value) => ({
                  value,
                  label: t('app.events.names.' + value),
                }))}
                value={draft.naming ?? 'date'}
                onChange={(naming) => patch({ naming })}
              />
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
        </div>
        <TournamentSizeFields
          value={{
            rounds: String(draft.plannedRounds || ''),
            maxPlayers: String(draft.maxPlayers || ''),
            maxTables: String(draft.maxTables || ''),
          }}
          savedRounds={savedRounds}
          error={errors.plannedRounds ?? errors.maxPlayers ?? errors.maxTables}
          onChange={({ rounds, maxPlayers, maxTables }) =>
            patch({
              plannedRounds: Number(rounds),
              maxPlayers: Number(maxPlayers),
              maxTables: Number(maxTables),
            })
          }
        />
      </fieldset>
      <fieldset disabled={busy}>
        <legend>{t('app.createTournament.gameRules')}</legend>
        <HouseRulesFields
          value={{
            tracksKills,
            tracksFirstBlood,
            tracksWinMethod,
            winMethods,
            tieBreakers: cleanTieBreakers(draft.tieBreakers),
            maxBracket,
            ruleTags,
          }}
          onChange={patch}
          tieBreakersNote={draft.id && t('app.tieBreakers.eventNote')}
        />
      </fieldset>
    </MoreOptions>
  );
}
