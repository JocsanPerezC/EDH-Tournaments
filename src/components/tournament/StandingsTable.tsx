import { Fragment, useId, useState, type ReactNode } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { PlayerDeckTag } from '@/components/decks/PlayerDeckTag';
import { PairFaces } from '@/components/tournament/PairFaces';
import { playerNames } from '@/components/tournament/playerNames';
import { StandingNames } from '@/components/tournament/StandingNames';
import { standingPlayers } from '@/domain/pairs';
import { activeTieBreakers, isTracked, TIE_BREAKERS, type TieBreaker } from '@/domain/tieBreakers';
import { formatDuration } from '@/domain/timing';
import type { Standing } from '@/domain/types';
import i18n from '@/i18n';

/** Ayuda de una columna: se abre tocando o con el teclado, no solo al pasar el mouse. */
function ColumnHelp({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span
      className="column-help"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <button
        type="button"
        className="app-help column-help__button"
        aria-label={i18n.t('app.tournament.columnHelp', { label })}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        <Info aria-hidden />
      </button>
      {open && (
        <span id={id} role="note" className="column-help__popover">
          {text}
        </span>
      )}
    </span>
  );
}

function Heading({ label, help }: { label: string; help?: string }) {
  return (
    <span>
      {label}
      {help && <ColumnHelp label={label} text={help} />}
    </span>
  );
}

const percent = (value: number) => `${Math.round(value)}%`;
const record = (row: Standing) => `${row.wins}-${row.losses}-${row.draws}`;

const tieValues: Record<TieBreaker, (row: Standing) => string> = {
  kills: (row) => String(row.kills),
  opponents: (row) => row.opponentStrength.toFixed(1),
  time: (row) => (row.averageWinTime === undefined ? '—' : formatDuration(row.averageWinTime)),
  firstBlood: (row) => String(row.firstBloods),
};
const tieLabels = {
  kills: 'app.common.kills',
  opponents: 'app.tournament.opponentStrength',
  time: 'app.tournament.averageWinTime',
  firstBlood: 'app.common.firstBlood',
} as const;
const tieHelps = {
  opponents: 'app.tournament.opponentHelp',
  time: 'app.tournament.averageWinTimeHelp',
} as const;

/**
 * Tabla de clasificación de la app y de la vista pública. Las columnas que desempatan van en el
 * orden elegido y las que solo informan, después. En celular quedan puesto, jugador y
 * puntos; el resto se abre por jugador.
 */
export function StandingsTable({
  rows,
  tracksKills,
  tracksFirstBlood,
  tieBreakers,
  freeTables = false,
  movedRankIds = [],
  youId,
  className = '',
}: {
  rows: Standing[];
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  /** Desempate del torneo o del evento; sin él, el orden de siempre. */
  tieBreakers?: readonly TieBreaker[];
  /** Mesas libres: solo cuentan los puntos y se ve cuántas mesas jugó cada quien. */
  freeTables?: boolean;
  movedRankIds?: string[];
  /** Jugador con sesión: su fila se marca con "Tú". */
  youId?: string;
  className?: string;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const baseId = useId();
  const rules = { tracksKills, tracksFirstBlood, tieBreakers };
  const used = freeTables ? [] : activeTieBreakers(rules);
  const tieColumns = [
    ...used,
    ...TIE_BREAKERS.filter((item) => isTracked(item, rules) && !used.includes(item)),
  ];
  // Columnas que en celular pasan al detalle de cada jugador. El récord ya va junto al nombre.
  const extras = (row: Standing) => [
    [i18n.t('app.common.winRate'), percent(row.winRate)],
    ...tieColumns.map((item) => [i18n.t(tieLabels[item]), tieValues[item](row)]),
    ...(freeTables ? [] : [[i18n.t('app.tournament.rounds'), String(row.roundsPlayed)]]),
  ];
  // #, jugador, puntos, récord, win rate, rondas y el botón de detalle, más las de desempate.
  const columnCount = 7 + tieColumns.length;
  const extra = (content: ReactNode, key?: string) => (
    <td key={key} className="standings-table__extra">
      {content}
    </td>
  );
  const extraHead = (content: ReactNode, key?: string) => (
    <th key={key} className="standings-table__extra" scope="col">
      {content}
    </th>
  );
  return (
    <div className={`standings-table ${className}`}>
      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">{i18n.t('app.common.name')}</th>
            <th scope="col">{i18n.t('app.common.points')}</th>
            {freeTables && <th scope="col">{i18n.t('app.freeTables.tables')}</th>}
            {extraHead(
              <Heading
                label={i18n.t('app.tournament.record')}
                help={i18n.t('app.tournament.recordHelp')}
              />,
            )}
            {extraHead(
              <Heading
                label={i18n.t('app.common.winRate')}
                help={i18n.t('app.common.winRateHelp')}
              />,
            )}
            {tieColumns.map((item) =>
              extraHead(
                <Heading
                  label={i18n.t(tieLabels[item])}
                  help={
                    item === 'opponents' || item === 'time' ? i18n.t(tieHelps[item]) : undefined
                  }
                />,
                item,
              ),
            )}
            {!freeTables && extraHead(i18n.t('app.tournament.rounds'))}
            <th scope="col" className="standings-table__toggle">
              <span className="sr-only">{i18n.t('app.tournament.details')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const open = expanded.includes(row.player.id);
            const moreId = `${baseId}-${row.player.id}`;
            const members = standingPlayers(row);
            const isYou = members.some((player) => player.id === youId);
            return (
              <Fragment key={row.player.id}>
                <tr
                  className={[
                    row.rank <= 3 ? `is-podium is-podium--${row.rank}` : '',
                    movedRankIds.includes(row.player.id) ? 'standings-row--moved' : '',
                    isYou ? 'is-you' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <td>{row.rank}</td>
                  <td>
                    <PairFaces players={members} className="standings-table__avatar" />
                    <span className="player-name-stack">
                      <span>
                        <StandingNames row={row} />
                        {isYou && <span className="you-tag">{i18n.t('app.tournament.you')}</span>}
                        {!members.every((player) => player.active) && (
                          <small>{i18n.t('app.common.withdrawn')}</small>
                        )}
                      </span>
                      {members.map((player) => (
                        <PlayerDeckTag key={player.id} deck={player.deck} />
                      ))}
                      <span className="standings-table__record">
                        {i18n.t('app.tournament.recordShort', {
                          wins: row.wins,
                          losses: row.losses,
                          draws: row.draws,
                        })}
                      </span>
                    </span>
                  </td>
                  <td>
                    <strong>{row.points}</strong>
                  </td>
                  {freeTables && <td>{row.roundsPlayed}</td>}
                  {extra(record(row))}
                  {extra(percent(row.winRate))}
                  {tieColumns.map((item) => extra(tieValues[item](row), item))}
                  {!freeTables && extra(row.roundsPlayed)}
                  <td className="standings-table__toggle">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={moreId}
                      aria-label={i18n.t('app.tournament.showDetails', {
                        player: playerNames(members),
                      })}
                      onClick={() =>
                        setExpanded((ids) =>
                          open ? ids.filter((id) => id !== row.player.id) : [...ids, row.player.id],
                        )
                      }
                    >
                      <ChevronDown aria-hidden />
                    </button>
                  </td>
                </tr>
                {open && (
                  <tr className="standings-table__more" id={moreId}>
                    <td colSpan={columnCount}>
                      <dl>
                        {members.map(
                          ({ id, deck }) =>
                            deck && (
                              <div key={id} className="is-wide">
                                <dt>
                                  {i18n.t(
                                    deck.commander
                                      ? 'app.tournament.commander'
                                      : 'app.tournament.deck',
                                  )}
                                </dt>
                                <dd>{deck.commander ?? deck.name}</dd>
                              </div>
                            ),
                        )}
                        {extras(row).map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
