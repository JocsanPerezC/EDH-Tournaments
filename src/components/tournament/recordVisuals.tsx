import type { ReactNode } from 'react';
import {
  Activity,
  Crown as CrownIcon,
  Droplet,
  Flame,
  Skull,
  Star,
  Timer,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import {
  ArrowGlyph,
  BalanceGlyph,
  Crown,
  FlameTrail,
  KillTally,
  RoundPips,
  Sparkline,
  SwordLink,
} from '@/components/tournament/BattleGlyphs';
import type { RecordKey, TournamentStatistics } from '@/domain/statisticsRecords';

/** Icono de cada récord de mérito cuando es una habilidad en la carta de la figura. */
export const RECORD_ICONS: Partial<Record<RecordKey, LucideIcon>> = {
  hunter: Skull,
  firstBlood: Droplet,
  tableHead: CrownIcon,
  unstoppable: Flame,
  bestRound: Star,
  fastestWin: Timer,
  comeback: TrendingUp,
  constant: Activity,
};

/** El dibujo que acompaña la cifra de cada récord. */
export function recordGlyph(key: RecordKey, statistics: TournamentStatistics): ReactNode {
  const value = statistics[key].value;
  switch (key) {
    case 'hunter':
    case 'bloodiestTable':
      return <KillTally count={value} />;
    case 'unstoppable':
      return <FlameTrail count={value} />;
    case 'perfectAttendance':
      return <RoundPips count={value} />;
    case 'rivals':
      return <SwordLink />;
    case 'closestTable':
      return <BalanceGlyph difference={value} />;
    case 'comeback':
      return <ArrowGlyph value={value} />;
    case 'drawRoyalty':
      return (
        <div className="battle-draw-mark" aria-hidden="true">
          <span /> <span /> <span />
        </div>
      );
    case 'constant':
      return <Sparkline scores={statistics.constant.scores} />;
    case 'fastestWin':
      return (
        <svg className="battle-stopwatch" viewBox="0 0 48 52" aria-hidden="true">
          <circle cx="24" cy="29" r="19" />
          <path d="M24 29V17M19 4h10M24 4v6M39 12l3-3" />
        </svg>
      );
    case 'tableHead':
      return <Crown className="battle-crown" />;
    case 'punchingBag':
      return (
        <svg className="battle-target" viewBox="0 0 56 56" aria-hidden="true">
          <circle cx="28" cy="28" r="21" />
          <circle cx="28" cy="28" r="12" />
          <circle cx="28" cy="28" r="3" />
        </svg>
      );
    case 'losingStreak':
      return (
        <div className="battle-rain" aria-hidden="true">
          {Array.from({ length: Math.min(value, 6) }, (_, index) => (
            <i key={index} />
          ))}
        </div>
      );
    default:
      return null;
  }
}
