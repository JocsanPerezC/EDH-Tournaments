import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/** De dónde salen los puntos y qué viene después de ellos. */
export const standingsDescription = ({ freeTables }: Pick<Tournament, 'freeTables'>) =>
  i18n.t(
    freeTables
      ? 'app.freeTables.standings.description'
      : 'app.tournament.standingsInfo.description',
  );
