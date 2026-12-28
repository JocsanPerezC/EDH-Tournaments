import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { ColorPips } from '@/components/decks/ColorPips';
import type { ProfileCommander } from '@/domain/publicProfile';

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
 * El jugador como carta: su comandante más jugado pone el arte y los colores del marco, sus
 * logros son las habilidades y la esquina, sus victorias y derrotas.
 */
export function StatCard({
  name,
  format,
  commander,
  artist,
  abilities,
  flavor,
  wins,
  losses,
  draws,
}: {
  name: string;
  format: string;
  commander?: ProfileCommander;
  artist?: string;
  abilities: CardAbility[];
  flavor?: string;
  wins: number;
  losses: number;
  draws: number;
}) {
  const { t } = useTranslation();
  return (
    <article className="stat-card">
      <div
        className="stat-card__frame"
        style={{ '--frame': frame(commander?.colors ?? '') } as CSSProperties}
      >
        <header className="stat-card__bar">
          <h2>{name}</h2>
          {commander && <ColorPips colors={commander.colors} symbols />}
        </header>
        <CardArt image={commander?.image} alt={commander?.name} eager />
        <p className="stat-card__bar">{t('app.playerStatistics.card.type', { format })}</p>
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
          <strong className="stat-card__record">
            <span aria-hidden="true">
              {wins}/{losses}
            </span>
            <span className="sr-only">
              {t('app.common.wins')}: {wins}. {t('app.common.losses')}: {losses}.
            </span>
          </strong>
        </div>
      </div>
      <footer>
        <span>
          {commander?.name}
          {commander?.image && (
            <small>{t('app.playerStatistics.card.artist', { artist: artist ?? 'Scryfall' })}</small>
          )}
        </span>
        <span>
          {t('app.common.draws')}: {draws}
        </span>
      </footer>
    </article>
  );
}
