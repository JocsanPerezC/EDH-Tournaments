// ISO 3166-1 (y Kosovo). El nombre sale de Intl en el idioma activo; aquí solo van los códigos.
export const COUNTRIES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR ' +
  'BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC ' +
  'EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK ' +
  'HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC ' +
  'LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU ' +
  'RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN ' +
  'TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

/** Las sedes guardadas antes de existir el país son de Costa Rica. */
export const LEGACY_COUNTRY = 'CR';
export const countryOf = (place: { country?: string }) => place.country || LEGACY_COUNTRY;

const names = new Map<string, Intl.DisplayNames>();
export function countryName(code: string, language: string) {
  let display = names.get(language);
  if (!display)
    names.set(language, (display = new Intl.DisplayNames(language, { type: 'region' })));
  try {
    return display.of(code) ?? code;
  } catch {
    return code;
  }
}

type ZonedLocale = Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
function zonesOf(country: string) {
  const locale = new Intl.Locale('und', { region: country }) as ZonedLocale;
  return locale.getTimeZones?.() ?? locale.timeZones ?? [];
}

/** Zonas del país si `timeZone` no es una de ellas; vacío si coincide o no se puede saber. */
export function otherZones(country: string, timeZone: string) {
  const zones = zonesOf(country);
  // Una misma zona puede tener dos nombres (Asia/Calcutta y Asia/Kolkata).
  const current = new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone;
  return zones.includes(current) || zones.includes(timeZone) ? [] : zones;
}

/**
 * País de una zona horaria. Si el navegador no sabe qué zonas tiene cada país, vale el del
 * idioma («es-MX»); sin ninguno de los dos, cadena vacía.
 */
export function countryOfZone(timeZone: string, language = '') {
  const region = language.match(/^[a-z]{2,3}(?:-[A-Z][a-z]{3})?-([A-Z]{2})\b/)?.[1] ?? '';
  const spoken = COUNTRIES.includes(region) ? [region] : [];
  return (
    [...spoken, ...COUNTRIES].find((code) => zonesOf(code).includes(timeZone)) ?? spoken[0] ?? ''
  );
}

let home: string | undefined;
/** País del dispositivo. Solo sirve para sugerir; no se guarda ni pide permiso de ubicación. */
export function homeCountry() {
  home ??= countryOfZone(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    globalThis.navigator?.language,
  );
  return home;
}

/** Nombre del país solo si es distinto al de quien mira; si no, cadena vacía. */
export function foreignCountry(place: { country?: string }, language: string) {
  const country = countryOf(place);
  return country === homeCountry() ? '' : countryName(country, language);
}
