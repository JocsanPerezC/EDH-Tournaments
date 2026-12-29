import { Gamepad2, Swords, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatCard, WinLoss } from '@/components/decks/StatCard';
import { WinMethodBreakdown } from '@/components/tournament/WinMethodBreakdown';
import { Metric } from '@/components/ui/Metric';
import { playerCommander } from '@/domain/commanders';
import type { Player } from '@/domain/types';
import type { WinMethodCount } from '@/domain/winMethods';
import { AccountPrompt } from '@/features/trial/components/AccountPrompt';

/** Una historia inventada: en la prueba no hay partidas anteriores que contar. */
const SAMPLE = { games: 24, wins: 9, losses: 14, draws: 1, kills: 31, podiums: 4 };
const SAMPLE_METHODS: WinMethodCount[] = [
  { method: 'commanderDamage', wins: 5, averageSeconds: 3120 },
  { method: 'combo', wins: 3, averageSeconds: 2460 },
  { method: 'combat', wins: 1, averageSeconds: 4080 },
];

/** Sección Estadísticas: un ejemplo, marcado como tal, de lo que se junta con una cuenta. */
export function TrialStatistics({ player }: { player: Player }) {
  const { t } = useTranslation();
  return (
    <section className="standings-board">
      <header>
        <h2>
          {t('landing.trial.tabs.statistics')}
          <span className="trial-tag">{t('landing.trial.example')}</span>
        </h2>
      </header>
      <p className="trial-lead">{t('landing.trial.statisticsLead')}</p>
      <div className="trial-statistics">
        <StatCard
          name={player.name}
          heading="h3"
          type={t('app.playerStatistics.card.type', { format: 'Commander' })}
          commander={playerCommander(player)}
          // La primera persona siempre juega la Atraxa de ejemplo.
          artist="Victor Adame Minguez"
          abilities={[
            {
              icon: Swords,
              name: t('landing.sides.cardWins'),
              text: t('landing.sides.cardWinsText'),
            },
            {
              icon: Trophy,
              name: t('app.playerStatistics.card.champion'),
              text: t('app.playerStatistics.card.position', {
                position: 1,
                podiums: SAMPLE.podiums,
              }),
            },
          ]}
          corner={<WinLoss wins={SAMPLE.wins} losses={SAMPLE.losses} />}
          note={`${t('app.common.draws')}: ${SAMPLE.draws}`}
        />
        <div>
          <div className="overview-board__metrics">
            <Metric label={t('landing.trial.sampleGames')} value={SAMPLE.games} icon={Gamepad2} />
            <Metric label={t('app.common.wins')} value={SAMPLE.wins} icon={Trophy} />
            <Metric label={t('app.common.kills')} value={SAMPLE.kills} icon={Swords} />
          </div>
          <h3>{t('landing.sides.cardWins')}</h3>
          <WinMethodBreakdown methods={SAMPLE_METHODS} />
        </div>
      </div>
      <AccountPrompt>{t('landing.trial.statisticsLocked')}</AccountPrompt>
    </section>
  );
}
