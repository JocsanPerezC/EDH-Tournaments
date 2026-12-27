import { useTranslation } from 'react-i18next';
import { useListFilters } from '@/components/ui/useListFilters';
import type { PlayerTournamentResult } from '@/data/playerRepository';
import type { PlayerEvent } from '@/domain/eventStandings';

/** Un torneo o un evento del historial, con lo que se usa para buscarlo. */
type Entry = {
  id: string;
  kind: 'torneos' | 'eventos';
  name: string;
  format: string;
  ended: boolean;
  rank: number;
};

const formatKey = (format: string) => format.trim().toLocaleLowerCase();

/** Busca en el historial por nombre o formato y lo filtra por tipo, estado, puesto y formato. */
export function useHistoryFilters(history: PlayerTournamentResult[], events: PlayerEvent[]) {
  const { t } = useTranslation();
  const entries: Entry[] = [
    ...events.map(({ id, name, format, ended, standing }) => ({
      id,
      kind: 'eventos' as const,
      name,
      format,
      ended,
      rank: standing.rank,
    })),
    ...history.map(({ id, name, format, isFinal, position }) => ({
      id,
      kind: 'torneos' as const,
      name,
      format,
      ended: isFinal,
      rank: position,
    })),
  ];
  const formats = [
    ...new Map(entries.map(({ format }) => [formatKey(format), format.trim()])),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const list = useListFilters(entries, ({ name, format }) => `${name} ${format}`, [
    // El tipo y el formato solo aparecen si hay de dónde elegir.
    ...(events.length && history.length
      ? [
          {
            name: 'tipo',
            label: t('app.playerHistory.filters.kind'),
            options: [
              { value: '', label: t('app.playerHistory.filters.allKinds') },
              { value: 'torneos', label: t('app.playerHistory.tournaments') },
              { value: 'eventos', label: t('app.playerHistory.events') },
            ],
            matches: (entry: Entry, value: string) => entry.kind === value,
          },
        ]
      : []),
    {
      name: 'estado',
      label: t('app.dashboard.filters.status'),
      options: [
        { value: '', label: t('app.dashboard.filters.allStatuses') },
        { value: 'activo', label: t('app.playerStatistics.provisional') },
        { value: 'finalizado', label: t('app.playerHistory.filters.ended') },
      ],
      matches: (entry, value) => entry.ended === (value === 'finalizado'),
    },
    {
      name: 'puesto',
      label: t('app.playerHistory.filters.place'),
      options: [
        { value: '', label: t('app.playerHistory.filters.anyPlace') },
        { value: '1', label: t('app.playerHistory.filters.first') },
        { value: '3', label: t('app.playerHistory.filters.podium') },
      ],
      // Mientras sigue en juego, el puesto es provisional y no cuenta.
      matches: (entry, value) => entry.ended && entry.rank <= Number(value),
    },
    ...(formats.length > 1
      ? [
          {
            name: 'formato',
            label: t('app.dashboard.filters.format'),
            options: [
              { value: '', label: t('app.dashboard.filters.allFormats') },
              ...formats.map(([value, label]) => ({ value, label })),
            ],
            matches: (entry: Entry, value: string) => formatKey(entry.format) === value,
          },
        ]
      : []),
  ]);
  const shows = (kind: Entry['kind'], id: string) =>
    list.visible.some((entry) => entry.kind === kind && entry.id === id);
  return {
    list,
    history: history.filter(({ id }) => shows('torneos', id)),
    events: events.filter(({ id }) => shows('eventos', id)),
  };
}
