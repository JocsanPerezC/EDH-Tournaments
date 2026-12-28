import { Biohazard, Crown, Dices, HeartCrack, Shuffle, Timer, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PlayerTableStatistics } from '@/data/playerRepository';
import { formatDuration } from '@/domain/timing';

const OUT_ICONS: Record<PlayerTableStatistics['outs'][number]['reason'], LucideIcon> = {
  life: HeartCrack,
  commander: Crown,
  poison: Biohazard,
};

/** Lo que contó Life Counter: una ficha con un dato por casilla. */
export function TableFacts({
  table,
  decimal,
}: {
  table: PlayerTableStatistics;
  decimal: (value: number) => string;
}) {
  const { t } = useTranslation();
  const facts = [
    table.averageMulligans !== undefined && {
      icon: Shuffle,
      label: t('app.playerStatistics.tableMulligans'),
      value: decimal(table.averageMulligans),
    },
    table.firstGames > 0 && {
      icon: Dices,
      label: t('app.playerStatistics.tableFirst'),
      value: t('app.playerStatistics.tableFirstValue', {
        wins: table.firstWins,
        games: table.firstGames,
      }),
    },
    table.averageSeconds !== undefined && {
      icon: Timer,
      label: t('app.playerStatistics.tableTime'),
      value: formatDuration(table.averageSeconds * 1000),
    },
    table.outs.length > 0 && {
      icon: OUT_ICONS[table.outs[0].reason],
      label: t('app.playerStatistics.tableOut'),
      value: t(`app.playerStatistics.tableOuts.${table.outs[0].reason}`),
    },
  ].filter((fact) => fact !== false);
  return (
    <section className="table-facts">
      <h3>{t('app.playerStatistics.table')}</h3>
      <dl>
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label}>
            <dt>
              <Icon size={22} aria-hidden="true" />
              {label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>{t('app.playerStatistics.tableHelp', { count: table.games })}</p>
    </section>
  );
}
