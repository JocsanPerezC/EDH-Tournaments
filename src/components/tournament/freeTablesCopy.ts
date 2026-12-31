// Textos de las mesas libres que comparten la pantalla del torneo y la ventana de armar mesa.
import type { FreePlayer } from '@/domain/freeTables';
import i18n from '@/i18n';

type Waiting = Pick<FreePlayer, 'since' | 'tables'>;

export const tablesPlayed = (count: number) => i18n.t('app.freeTables.played', { count });

const waited = (minutes: number) =>
  minutes < 60
    ? i18n.t('app.freeTables.waitMinutes', { minutes })
    : i18n.t('app.freeTables.waitHours', {
        hours: Math.floor(minutes / 60),
        minutes: minutes % 60,
      });

const minutesSince = (since: number, now: number) =>
  Math.max(0, Math.floor((now - since) / 60_000));

/** «38 min · 2 mesas», «Recién · 1 mesa» o «Aún no juega». */
export function freeNote({ since, tables }: Waiting, now: number) {
  if (since === undefined) return i18n.t('app.freeTables.notYet');
  const minutes = minutesSince(since, now);
  return `${minutes ? waited(minutes) : i18n.t('app.freeTables.waitNow')} · ${tablesPlayed(tables)}`;
}

/** Lo mismo, en frase, para elegir a quién sentar. */
export function waitNote({ since, tables }: Waiting, now: number) {
  if (since === undefined) return i18n.t('app.freeTables.notYet');
  const minutes = minutesSince(since, now);
  return minutes
    ? i18n.t('app.freeTables.waitingFor', { time: waited(minutes), tables: tablesPlayed(tables) })
    : i18n.t('app.freeTables.justFinished', { tables: tablesPlayed(tables) });
}

export const nameList = (names: string[]) =>
  new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(names);
