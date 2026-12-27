import type { Tournament } from '@/domain/types';
import { normalizedWebsite } from '@/domain/venues';

/**
 * Enlace de Magic Companion listo para guardar o abrir; `null` si no es de Wizards. Así el
 * botón «Abrir en Companion» nunca lleva a otro sitio. La base exige lo mismo.
 */
export function companionLink(input?: string | null) {
  const website = normalizedWebsite(input ?? '');
  if (!website) return website;
  const url = new URL(website);
  url.protocol = 'https:';
  return !url.port && /(^|\.)wizards\.com$/.test(url.hostname) ? url.href : null;
}

/** El enlace propio del torneo o, si no tiene, el de su evento. */
export const tournamentCompanion = (tournament: Tournament) =>
  tournament.companionUrl || tournament.eventCompanionUrl;
