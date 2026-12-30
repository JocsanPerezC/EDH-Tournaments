/** Secciones de un evento en la URL de quien lo organiza; sin ninguna, el resumen. */
const sections = ['fechas', 'clasificacion', 'estadisticas', 'configuracion'] as const;
export type EventSection = (typeof sections)[number];

export const eventSection = (value?: string) => sections.find((section) => section === value);

/** Las pestañas que tenía esta página, para que los enlaces guardados sigan sirviendo. */
const formerTabs: Record<string, EventSection> = { standings: 'clasificacion', history: 'fechas' };

/** A dónde llevar una dirección que ya no existe, o `undefined` si es válida. */
export function eventRedirect(id: string, section: string | undefined, tab: string | null) {
  const base = '/eventos/' + id;
  if (id === 'nuevo') return section ? base : undefined;
  // El formulario estaba en su propia página; ahora son los Ajustes.
  if (section === 'editar') return base + '/configuracion';
  if (section) return eventSection(section) ? undefined : base;
  return tab && Object.hasOwn(formerTabs, tab) ? base + '/' + formerTabs[tab] : undefined;
}
