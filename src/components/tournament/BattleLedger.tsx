import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/Avatar';
import {
  RECORD_ORDER,
  recordHolders,
  recordLayout,
  recordPlayers,
  recordStatus,
  TABLE_RECORDS,
  type RecordKey,
  type TableHighlight,
  type TournamentStatistics,
} from '@/domain/statisticsRecords';
import type { WinMethodStatistics } from '@/domain/winMethodStatistics';
import { WinMethodBreakdown } from '@/components/tournament/WinMethodBreakdown';
import type { Player } from '@/domain/types';
import { formatDuration } from '@/domain/timing';
import { CountUp, RoundPips } from '@/components/tournament/BattleGlyphs';
import { RECORD_ICONS, recordGlyph } from '@/components/tournament/recordVisuals';
import { TableBoard } from '@/components/tournament/TableBoard';
import { ArtCredits } from '@/components/decks/ArtCredits';
import { CardArt } from '@/components/decks/CardArt';
import { StatCard, WinLoss } from '@/components/decks/StatCard';
import { useArtists } from '@/components/decks/useArtists';
import { commanderKey, playerCommander, type Commander } from '@/domain/commanders';

interface BattleLedgerProps {
  statistics: TournamentStatistics;
  tracksKills?: boolean;
  tracksFirstBlood?: boolean;
  /** "Así se ganó el torneo": solo se muestra si hay victorias con la forma anotada. */
  winMethods?: WinMethodStatistics;
}

/** Columnas (de 6) para que cada fila de tarjetas cierre sin huecos. */
function recordSpans(count: number) {
  const spans = Array<number>(count).fill(2);
  if (count === 1) return [6];
  if (count % 3 === 2) spans.splice(-2, 2, 3, 3);
  if (count % 3 === 1) spans.splice(-4, 4, 3, 3, 3, 3);
  return spans;
}

export function BattleLedger({
  statistics,
  tracksKills = true,
  tracksFirstBlood = false,
  winMethods,
}: BattleLedgerProps) {
  const { t, i18n } = useTranslation();
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const names = (players: Player[]) =>
    players.length > 3
      ? `${list.format(players.slice(0, 3).map((player) => player.name))} +${players.length - 3}`
      : list.format(players.map((player) => player.name));

  const statuses = RECORD_ORDER.filter(
    (key) =>
      (tracksKills || (key !== 'hunter' && key !== 'bloodiestTable')) &&
      (tracksFirstBlood || key !== 'firstBlood'),
  ).map((key) => [key, recordStatus(statistics, key)] as const);
  const notable = statuses.filter(([, status]) => status === 'notable').map(([key]) => key);
  const playerRecords = notable.filter((key) => !TABLE_RECORDS.includes(key));
  const tableRecords = notable.filter((key) => TABLE_RECORDS.includes(key));
  const unsettled = statuses.filter(([, status]) => status !== 'notable');
  const { figure } = statistics;
  const { featured, others } = recordLayout(statistics, playerRecords);
  // Sin récords para poner en grande, las notas pequeñas ocupan el lado de la carta.
  const side = featured.length ? featured : figure ? others : [];
  const notes = side === others ? [] : others;
  const spans = recordSpans(notes.length);
  // Los sellos siguen el orden en que se leen: la portada, las mesas y lo demás.
  const order = [...side, ...tableRecords, ...notes];
  const stamp = (key: RecordKey) => String(order.indexOf(key) + 1).padStart(2, '0');

  const figureCommander = playerCommander(figure?.player);
  const shown = [
    ...featured.flatMap(artOf),
    ...tableRecords.flatMap((key) =>
      (statistics[key] as TableHighlight).tables[0].seats.map((seat) =>
        playerCommander(seat.player),
      ),
    ),
  ];
  const artists = useArtists([figureCommander, ...shown].map((commander) => commander?.image));

  /** Hasta dos comandantes con arte entre quienes tienen el récord; el de la figura ya se ve. */
  function artOf(key: RecordKey) {
    const commanders = recordPlayers(statistics, key).flatMap((player) => {
      const commander = playerCommander(player);
      return commander?.image && player.id !== figure?.player.id ? [commander] : [];
    });
    return [
      ...new Map(commanders.map((commander) => [commanderKey(commander), commander])).values(),
    ].slice(0, 2);
  }

  const holders = (players: Player[]) => (
    <div className="battle-holders">
      <span className="battle-holders__faces">
        {players.slice(0, 4).map((player) => (
          <Avatar
            key={player.id}
            name={player.name}
            src={player.avatarUrl}
            className="battle-holder"
          />
        ))}
      </span>
      <strong>{names(players)}</strong>
    </div>
  );

  const fastestTables = () =>
    statistics.fastestWin.tables
      .map((table) =>
        t('app.statistics.tableLabel', { table: table.tableNumber, round: table.roundNumber }),
      )
      .join(' / ');

  /** Un título de la figura como habilidad de su carta: "7 kills.". */
  const abilityText = (key: RecordKey) =>
    key === 'fastestWin'
      ? `${formatDuration(statistics.fastestWin.value * 1000)} (${fastestTables()}).`
      : `${new Intl.NumberFormat(i18n.language).format(statistics[key].value)} ${t(
          `app.statistics.units.${key}`,
          { count: statistics[key].value },
        )}.`;

  const value = (key: RecordKey) =>
    key === 'fastestWin' ? (
      // El tiempo se lee como reloj ("31:20") y debajo va la mesa donde ocurrió.
      <div className="battle-record__value">
        <strong>{formatDuration(statistics.fastestWin.value * 1000)}</strong>
        <span>{fastestTables()}</span>
      </div>
    ) : (
      <div className="battle-record__value">
        <strong>
          <CountUp value={statistics[key].value} />
        </strong>
        <span>{t(`app.statistics.units.${key}`, { count: statistics[key].value })}</span>
      </div>
    );

  const recordNote = (key: RecordKey, art: Commander[] = [], span?: number) => (
    <article
      key={key}
      className={`battle-note battle-record battle-note--${key}${art.length ? ' has-art' : ''}`}
      style={span ? { gridColumn: `span ${span}` } : undefined}
    >
      <div className="battle-record__body">
        <div className="battle-note__stamp">
          {stamp(key)} / {t(`app.statistics.${key}`)}
        </div>
        {key === 'rivals'
          ? statistics.rivals.pairs.map((pair) => (
              <div key={pair.map((player) => player.id).join()}>{holders(pair)}</div>
            ))
          : holders(statistics[key as 'hunter'].players)}
        <div className="battle-record__score">
          {value(key)}
          {recordGlyph(key, statistics)}
        </div>
        <p className="battle-record__tagline">{t(`app.statistics.taglines.${key}`)}</p>
      </div>
      {art.length > 0 && (
        <div className="battle-record__art">
          {art.map((commander) => (
            <CardArt key={commander.name} image={commander.image} alt={commander.name} />
          ))}
        </div>
      )}
    </article>
  );

  return (
    <section className="battle-ledger" aria-label={t('app.statistics.title')}>
      <header className="battle-ledger__masthead">
        <div>
          <p>{t('app.statistics.eyebrow')}</p>
          <h2>{t('app.statistics.title')}</h2>
          <span>{t('app.statistics.subtitle')}</span>
        </div>
        <aside>
          <strong>
            <CountUp value={statistics.completedRounds} />
          </strong>
          <span>{t('app.statistics.roundsDone', { count: statistics.completedRounds })}</span>
          <RoundPips count={statistics.completedRounds} />
        </aside>
      </header>

      {!statistics.completedRounds ? (
        <div className="battle-ledger__empty">
          <svg viewBox="0 0 90 58" aria-hidden="true">
            <path d="M15 46 45 10l30 36M24 46h42M36 34h18" />
          </svg>
          <p>{t('app.statistics.noData')}</p>
        </div>
      ) : (
        <>
          {figure && (
            <div className={`card-hero${side.length ? '' : ' card-hero--alone'}`}>
              <StatCard
                crown
                heading="h3"
                name={figure.player.name}
                type={t('app.statistics.figureTitles', { count: figure.titles.length })}
                commander={figureCommander}
                artist={figureCommander?.image && artists[figureCommander.image]}
                abilities={figure.titles.map((key) => ({
                  icon: RECORD_ICONS[key] ?? Star,
                  name: t(`app.statistics.${key}`),
                  text: abilityText(key),
                }))}
                flavor={t(`app.statistics.taglines.${figure.titles[0]}`)}
                corner={<WinLoss wins={figure.wins} losses={figure.losses} />}
                note={`${t('app.common.draws')}: ${figure.draws}`}
              />
              {side.length > 0 && (
                <div className="battle-features">
                  {side.map((key) => recordNote(key, featured.length ? artOf(key) : []))}
                </div>
              )}
            </div>
          )}

          {tableRecords.length > 0 && (
            <section className="battle-section" aria-labelledby="battle-tables-title">
              <h3 id="battle-tables-title">{t('app.statistics.tablesTitle')}</h3>
              <div className="battle-tables">
                {tableRecords.map((key) => {
                  const record = statistics[key] as TableHighlight;
                  const [table] = record.tables;
                  return (
                    <article key={key} className={`battle-note battle-table battle-note--${key}`}>
                      <div className="battle-note__stamp">
                        {stamp(key)} / {t(`app.statistics.${key}`)}
                      </div>
                      <p className="battle-table__label">
                        {record.tables
                          .map((entry) =>
                            t('app.statistics.tableLabel', {
                              table: entry.tableNumber,
                              round: entry.roundNumber,
                            }),
                          )
                          .join(' / ')}
                      </p>
                      <TableBoard
                        seats={table.seats}
                        detail={(seat) =>
                          key === 'bloodiestTable'
                            ? `${seat.kills} ${t('app.statistics.units.hunter', { count: seat.kills })}`
                            : t('app.common.pointsShort', { count: seat.points })
                        }
                      >
                        {value(key)}
                      </TableBoard>
                      <p className="battle-record__tagline">
                        {t(`app.statistics.taglines.${key}`)}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {notes.length > 0 && (
            <section className="battle-section" aria-labelledby="battle-records-title">
              <h3 id="battle-records-title">
                {t(figure ? 'app.statistics.moreRecords' : 'app.statistics.recordsTitle')}
              </h3>
              <div className="battle-records">
                {notes.map((key, index) => recordNote(key, [], spans[index]))}
              </div>
            </section>
          )}

          {winMethods && winMethods.total > 0 && (
            <section className="battle-section" aria-labelledby="battle-win-methods-title">
              <h3 id="battle-win-methods-title">{t('app.statistics.winMethods.title')}</h3>
              <article className="battle-note battle-win-methods">
                <div className="battle-note__stamp">
                  {t('app.statistics.winMethods.stamp', { count: winMethods.total })}
                </div>
                <WinMethodBreakdown methods={winMethods.methods} />
                {(winMethods.specialists.length > 0 ||
                  winMethods.fastest ||
                  winMethods.rare.length > 0) && (
                  <dl className="battle-win-methods__facts">
                    {winMethods.specialists.length > 0 && (
                      <div>
                        <dt>{t('app.statistics.winMethods.specialist')}</dt>
                        {winMethods.specialists.map(({ player, method }) => (
                          <dd key={`${player.id}-${method}`}>
                            {t('app.statistics.winMethods.specialistValue', {
                              name: player.name,
                              count: winMethods.specialistValue,
                              by: t(`app.winMethods.by.${method}`),
                            })}
                          </dd>
                        ))}
                      </div>
                    )}
                    {winMethods.fastest && (
                      <div>
                        <dt>{t('app.statistics.winMethods.fastest')}</dt>
                        <dd>
                          {t('app.statistics.winMethods.fastestValue', {
                            by: t(`app.winMethods.by.${winMethods.fastest.method}`),
                            time: formatDuration(winMethods.fastest.averageSeconds * 1000),
                          })}
                        </dd>
                      </div>
                    )}
                    {winMethods.rare.length > 0 && (
                      <div>
                        <dt>{t('app.statistics.winMethods.rare')}</dt>
                        {winMethods.rare.map((entry) => (
                          <dd key={entry.method}>
                            {t('app.statistics.winMethods.rareValue', {
                              by: t(`app.winMethods.by.${entry.method}`),
                              name: list.format(entry.players.map((player) => player.name)),
                              table: t('app.statistics.tableLabel', {
                                table: entry.tableNumber,
                                round: entry.roundNumber,
                              }),
                            })}
                          </dd>
                        ))}
                      </div>
                    )}
                  </dl>
                )}
              </article>
            </section>
          )}

          {unsettled.length > 0 && (
            <section className="battle-unsettled" aria-labelledby="battle-unsettled-title">
              <h3 id="battle-unsettled-title">{t('app.statistics.unsettled')}</h3>
              <ul>
                {unsettled.map(([key, status]) => (
                  <li key={key}>
                    <strong>{t(`app.statistics.${key}`)}</strong>
                    <span>
                      {status === 'crowded'
                        ? t(
                            TABLE_RECORDS.includes(key)
                              ? 'app.statistics.tieTables'
                              : 'app.statistics.tiePlayers',
                            { count: recordHolders(statistics, key) },
                          )
                        : t(`app.statistics.empty.${key}`)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <ArtCredits commanders={shown} artists={artists} />
        </>
      )}
    </section>
  );
}
