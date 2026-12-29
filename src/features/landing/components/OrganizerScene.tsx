import { useTranslation } from 'react-i18next';

/** Módulos de un QR de ejemplo (decorativo): 11 × 11 con las tres esquinas de posición. */
const QR = [
  '11111010111',
  '10001001101',
  '10101011001',
  '10001000110',
  '11111010101',
  '00000011010',
  '11010110111',
  '01101001001',
  '10110111101',
  '01001100011',
  '11101011011',
];

const STANDINGS = [
  { name: 'Lina', color: 'blue', points: 11 },
  { name: 'Marco', color: 'green', points: 9 },
  { name: 'Sofía', color: 'violet', points: 8 },
];

/** Lo que maneja quien organiza: la pantalla del televisor, la entrada para unirse y el enlace. */
export function OrganizerScene() {
  const { t } = useTranslation();
  return (
    <div className="sides-scene" role="img" aria-label={t('landing.sides.organizerLabel')}>
      <div className="sides-stage">
        <div className="sides-tv">
          <p>
            <strong>{t('landing.sides.chatLinkTitle')}</strong>
            <span>24:10</span>
          </p>
          <div className="sides-tv__tables">
            {[1, 2, 3, 4].map((table) => (
              <div key={table}>
                <b>{table}</b>
                <span>
                  {[1, 2, 3, 4].map((card) => (
                    <i key={card} />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <ol>
            {STANDINGS.map((row) => (
              <li key={row.name}>
                {row.name} <b>{row.points}</b>
              </li>
            ))}
          </ol>
        </div>
        <div className="sides-ticket">
          <p>
            <small>{t('landing.sides.ticketCode')}</small>
            <strong>K7QWM9</strong>
          </p>
          <svg viewBox="0 0 11 11" shapeRendering="crispEdges">
            {QR.flatMap((row, y) =>
              [...row].map((cell, x) =>
                cell === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null,
              ),
            )}
          </svg>
        </div>
      </div>
      <div className="sides-chat">
        <p className="sides-chat__bubble">
          <b>Marco</b>
          {t('landing.sides.chatQuestion')}
        </p>
        <div className="sides-chat__bubble sides-chat__bubble--mine">
          <span className="sides-chat__link">
            <span className="sides-chat__link-head">
              <strong>{t('landing.sides.chatLinkTitle')}</strong>
              <small>{t('landing.sides.chatLinkMeta')}</small>
            </span>
            <ol>
              {STANDINGS.map((row, index) => (
                <li key={row.name}>
                  <span>{index + 1}</span>
                  <span className={`night-token night-token--${row.color}`}>{row.name[0]}</span>
                  <strong>{row.name}</strong>
                  <output>{row.points}</output>
                </li>
              ))}
            </ol>
          </span>
          <span className="sides-chat__url">edh-tournaments.vercel.app/t/sabado</span>
        </div>
        <p className="sides-chat__bubble">
          <b>Sofía</b>
          {t('landing.sides.chatReply')}
        </p>
      </div>
    </div>
  );
}
