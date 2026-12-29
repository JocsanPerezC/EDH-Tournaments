import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { ColorPips } from '@/components/decks/ColorPips';
import { Crown } from '@/components/tournament/BattleGlyphs';
import type { Commander } from '@/domain/commanders';

export type CardAbility = { icon: LucideIcon; name: string; text: string };

/** Tonos del marco, uno por color de maná; una carta de varios colores los mezcla. */
const FRAME: Record<string, string> = {
  W: '#efe6c6',
  U: '#8dbbe0',
  B: '#8a7f8f',
  R: '#e39a7e',
  G: '#8fc4a0',
};

function frame(colors: string) {
  const tones = [...colors].flatMap((color) => FRAME[color] ?? []);
  if (!tones.length) return '#c9c4bb';
  return tones.length === 1 ? tones[0] : `linear-gradient(100deg, ${tones.join(', ')})`;
}

/**
 * Una persona como carta: su comandante pone el arte y los colores del marco, sus logros son las
 * habilidades y la esquina, el número que la resume. Con `crown` es quien ganó: lleva corona.
 */
export function StatCard({
  name,
  heading: Heading = 'h2',
  type,
  commander,
  artist,
  abilities,
  flavor,
  corner,
  note,
  crown,
  lazy,
}: {
  name: string;
  heading?: 'h2' | 'h3';
  type: ReactNode;
  commander?: Commander;
  artist?: string;
  abilities: CardAbility[];
  flavor?: string;
  corner: ReactNode;
  note: string;
  crown?: boolean;
  /** Lejos del inicio de la página: el arte se pide al acercarse. */
  lazy?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <article className={`stat-card${crown ? ' stat-card--crowned' : ''}`}>
      {crown && <Crown className="stat-card__crown" />}
      <div
        className="stat-card__frame"
        style={{ '--frame': frame(commander?.colors ?? '') } as CSSProperties}
      >
        <header className="stat-card__bar">
          <Heading>{name}</Heading>
          {commander && <ColorPips colors={commander.colors} symbols />}
        </header>
        <CardArt image={commander?.image} alt={commander?.name} eager={!lazy} />
        <p className="stat-card__bar">{type}</p>
        <div className="stat-card__rules">
          <ul>
            {abilities.map(({ icon: Icon, name: ability, text }) => (
              <li key={ability}>
                <Icon size={18} aria-hidden="true" />
                <span>
                  <strong>{ability}.</strong> {text}
                </span>
              </li>
            ))}
          </ul>
          {flavor && <p>{flavor}</p>}
          <strong className="stat-card__record">{corner}</strong>
        </div>
      </div>
      <footer>
        <span>
          {commander?.name}
          {commander?.image && (
            <small>{t('app.playerStatistics.card.artist', { artist: artist ?? 'Scryfall' })}</small>
          )}
        </span>
        <span>{note}</span>
      </footer>
    </article>
  );
}

/** Victorias/derrotas, donde una criatura lleva fuerza y resistencia. */
export function WinLoss({ wins, losses }: { wins: number; losses: number }) {
  const { t } = useTranslation();
  return (
    <>
      <span aria-hidden="true">
        {wins}/{losses}
      </span>
      <span className="sr-only">
        {t('app.common.wins')}: {wins}. {t('app.common.losses')}: {losses}.
      </span>
    </>
  );
}
