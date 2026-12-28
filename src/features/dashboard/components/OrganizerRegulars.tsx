import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import type { RegularPlayer } from '@/domain/organizerStatistics';
import { OutcomeRecord } from '@/features/dashboard/components/OutcomeRecord';

/**
 * Quienes más vuelven, cada uno con su comandante principal. Si usó otros, asoman detrás como un
 * montoncito; el resultado es de la persona con todos sus mazos.
 */
export function OrganizerRegulars({ regulars }: { regulars: RegularPlayer[] }) {
  const { t } = useTranslation();
  return (
    <section className="player-history" aria-labelledby="organizer-regulars-title">
      <h2 id="organizer-regulars-title">{t('app.organizerStatistics.regulars')}</h2>
      <ol className="regular-cards">
        {regulars.map((regular, index) => (
          <li key={regular.key}>
            <span className={`regular-cards__pile is-${Math.min(regular.otherCommanders, 2)}`}>
              <CardArt image={regular.commander?.image} owner={regular.player.name} />
            </span>
            <strong className="regular-cards__rank">#{index + 1}</strong>
            <h3>{regular.player.name}</h3>
            <p>
              {t('app.publicProfile.tournamentsUnit', { count: regular.tournaments })}
              {regular.titles > 0 && (
                <strong>{t('app.organizerStatistics.titles', { count: regular.titles })}</strong>
              )}
            </p>
            <OutcomeRecord {...regular} />
            {regular.commander && (
              <small>
                {regular.commander.name}
                {regular.otherCommanders > 0 &&
                  ` ${t('app.organizerStatistics.otherCommanders', {
                    count: regular.otherCommanders,
                  })}`}
              </small>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
