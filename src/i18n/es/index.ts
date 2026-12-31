// Textos en español, partidos por área. Mantén las mismas claves en src/i18n/en/.
import { common, language } from '@/i18n/es/common';
import { landing } from '@/i18n/es/landing';
import { admin } from '@/i18n/es/admin';
import { auth } from '@/i18n/es/auth';
import { friends } from '@/i18n/es/friends';
import { player } from '@/i18n/es/player';
import { showcase } from '@/i18n/es/showcase';
import { statistics } from '@/i18n/es/statistics';
import { tournaments } from '@/i18n/es/tournaments';
import { openTournament } from '@/i18n/es/openTournament';
import { freeTables } from '@/i18n/es/freeTables';
import { pairs } from '@/i18n/es/pairs';
import { events } from '@/i18n/es/events';
import { companion } from '@/i18n/es/companion';
import { venues } from '@/i18n/es/venues';
import { eventFields } from '@/i18n/es/eventFields';

export const es = {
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
