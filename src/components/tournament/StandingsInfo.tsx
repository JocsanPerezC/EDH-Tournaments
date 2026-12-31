import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { standingsDescription } from '@/components/tournament/standingsDescription';
import { primary } from '@/components/ui/classes';
import { activeTieBreakers } from '@/domain/tieBreakers';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

export type StandingsRules = Pick<
  Tournament,
  'tracksKills' | 'tracksFirstBlood' | 'tieBreakers' | 'freeTables'
>;

/** Los pasos con los que se ordena una clasificación, con el desempate de ese torneo o evento. */
export function StandingsOrder({ rules }: { rules: StandingsRules }) {
  if (rules.freeTables)
    return (
      <ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
        <li>{i18n.t('app.freeTables.standings.points')}</li>
        <li>{i18n.t('app.freeTables.standings.shared')}</li>
      </ol>
    );
  return (
    <ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
      {(['points', 'results', 'winRate', ...activeTieBreakers(rules), 'shared'] as const).map(
        (step) => (
          <li key={step}>{i18n.t(`app.tournament.standingsInfo.${step}`)}</li>
        ),
      )}
    </ol>
  );
}

export function StandingsInfoDialog({
  rules,
  onClose,
}: {
  rules: StandingsRules;
  onClose: () => void;
}) {
  return (
    <Modal
      title={i18n.t('app.tournament.standingsInfo.title')}
      description={standingsDescription(rules)}
      onClose={onClose}
    >
      <StandingsOrder rules={rules} />
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        {i18n.t('app.tournament.standingsInfo.outcomes')}
      </p>
      <div className="mt-5 flex justify-end">
        <Button className={primary} onClick={onClose}>
          {i18n.t('app.tournament.standingsInfo.close')}
        </Button>
      </div>
    </Modal>
  );
}
