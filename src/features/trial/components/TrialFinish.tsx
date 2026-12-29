import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { Crown } from '@/components/tournament/BattleGlyphs';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';

const BENEFITS = ['save', 'invite', 'grow', 'statistics'] as const;

/** Cierre de la prueba: quién ganó y, al lado, lo que tendría el próximo torneo con una cuenta. */
export function TrialFinish({
  tournament,
  onStandings,
  onRestart,
}: {
  tournament: Tournament;
  onStandings: () => void;
  onRestart: () => void;
}) {
  const { t, i18n } = useTranslation();
  const title = useRef<HTMLHeadingElement>(null);
  // Quien usa lector de pantalla llega directo a quién ganó.
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  // Puede haber empate en el primer lugar; con toda la mesa empatada bastan tres cartas.
  const winners = standings(tournament)
    .filter((row) => row.rank === 1)
    .map((row) => row.player);
  const shown = winners.slice(0, 3);
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    winners.map((player) => player.name),
  );
  return (
    <section className="trial-finish">
      <div className="trial-finish__winner">
        <Crown className="trial-finish__crown" />
        <div className="trial-finish__cards" data-count={shown.length}>
          {shown.map((player) => (
            <CardArt key={player.id} image={player.deck?.commanderImage} eager />
          ))}
        </div>
        <h2 ref={title} tabIndex={-1}>
          {winners.length > 3
            ? t('landing.trial.finish.tied', { count: winners.length })
            : t('landing.trial.finish.won', { count: winners.length, names })}
        </h2>
        {winners.length === 1 && winners[0].deck?.commander && (
          <p>{t('landing.trial.finish.with', { commander: winners[0].deck.commander })}</p>
        )}
      </div>
      <div className="trial-finish__next">
        <h3>{t('landing.trial.finish.title')}</h3>
        <ul>
          {BENEFITS.map((key) => (
            <li key={key}>
              <Check aria-hidden />
              {t(`landing.trial.finish.${key}`)}
            </li>
          ))}
        </ul>
        <div className="trial-finish__actions">
          <Button asChild className={primary}>
            <Link to="/register">{t('landing.trial.createAccountFree')}</Link>
          </Button>
          <Button asChild variant="outline" className="app-button app-button--secondary">
            <Link to="/login">{t('landing.trial.haveAccount')}</Link>
          </Button>
        </div>
        <div className="trial-finish__links">
          <button type="button" onClick={onStandings}>
            {t('landing.trial.finish.podium')}
          </button>
          <button type="button" onClick={onRestart}>
            {t('landing.trial.finish.restart')}
          </button>
        </div>
      </div>
    </section>
  );
}
