import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FormatSelect } from '@/components/tournament/FormatSelect';
import { HouseRulesFields, type HouseRules } from '@/components/tournament/HouseRulesFields';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { field, primary } from '@/components/ui/classes';
import { hasStarted } from '@/domain/events';
import { cleanTieBreakers } from '@/domain/tieBreakers';
import type { Tournament } from '@/domain/types';
import { enabledWinMethods } from '@/domain/winMethods';

/** Nombre, formato y reglas de la prueba; lo mismo que se elige en un torneo real. */
export function TrialCustomize({
  tournament,
  onSave,
  onClose,
}: {
  tournament: Tournament;
  onSave: (change: Partial<Tournament>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [rules, setRules] = useState<HouseRules>({
    tracksKills: tournament.tracksKills !== false,
    tracksFirstBlood: tournament.tracksFirstBlood === true,
    tracksWinMethod: tournament.tracksWinMethod === true,
    winMethods: enabledWinMethods(tournament.winMethods),
    tieBreakers: cleanTieBreakers(tournament.tieBreakers),
    maxBracket: null,
    ruleTags: [],
  });
  const [nameMissing, setNameMissing] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    if (!name) {
      setNameMissing(true);
      event.currentTarget.querySelector<HTMLElement>('[name=name]')?.focus();
      return;
    }
    const { tracksKills, tracksFirstBlood, tracksWinMethod, winMethods, tieBreakers } = rules;
    onSave({
      name,
      format: String(form.get('format')),
      tracksKills,
      tracksFirstBlood,
      tracksWinMethod,
      winMethods,
      tieBreakers,
    });
  };
  return (
    <Modal title={t('landing.trial.customizeTitle')} onClose={onClose}>
      <form className="space-y-4" noValidate onSubmit={submit}>
        <label className="block text-sm font-semibold">
          {t('landing.trial.tournamentName')}
          <input
            name="name"
            defaultValue={tournament.name}
            className={field}
            aria-invalid={nameMissing || undefined}
            aria-describedby={nameMissing ? 'trial-name-error' : undefined}
            onInput={() => setNameMissing(false)}
          />
        </label>
        {nameMissing && (
          <p id="trial-name-error" className="app-field-error" role="alert">
            {t('app.createTournament.nameRequired')}
          </p>
        )}
        <label className="block text-sm font-semibold">
          {t('app.createTournament.format')}
          <FormatSelect name="format" initial={tournament.format} />
        </label>
        <section aria-labelledby="trial-rules-title">
          <h3 id="trial-rules-title" className="font-bold">
            {t('app.createTournament.gameRules')}
          </h3>
          <HouseRulesFields
            value={rules}
            onChange={setRules}
            showTournamentRules={false}
            tieBreakersLocked={hasStarted(tournament) ? t('app.tieBreakers.locked') : undefined}
          />
        </section>
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={onClose}
          >
            {t('app.common.cancel')}
          </Button>
          <Button className={primary}>{t('app.common.save')}</Button>
        </div>
      </form>
    </Modal>
  );
}
