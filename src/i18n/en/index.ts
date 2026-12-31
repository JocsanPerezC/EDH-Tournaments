// Textos en inglés, partidos por área. Mantén las mismas claves en src/i18n/es/.
import { common, language } from '@/i18n/en/common';
import { landing } from '@/i18n/en/landing';
import { admin } from '@/i18n/en/admin';
import { auth } from '@/i18n/en/auth';
import { friends } from '@/i18n/en/friends';
import { player } from '@/i18n/en/player';
import { showcase } from '@/i18n/en/showcase';
import { statistics } from '@/i18n/en/statistics';
import { tournaments } from '@/i18n/en/tournaments';
import { openTournament } from '@/i18n/en/openTournament';
import { freeTables } from '@/i18n/en/freeTables';
import { pairs } from '@/i18n/en/pairs';
import { events } from '@/i18n/en/events';
import { companion } from '@/i18n/en/companion';
import { venues } from '@/i18n/en/venues';
import { eventFields } from '@/i18n/en/eventFields';

export const en = {
  language,
  landing,
  app: {
    companion,
    events,
    friends,
    venues,
    eventFields,
    ...common,
    ...auth,
    ...tournaments,
    ...openTournament,
    ...freeTables,
    ...pairs,
    ...statistics,
    ...player,
    ...admin,
    ...showcase,
  },
};
