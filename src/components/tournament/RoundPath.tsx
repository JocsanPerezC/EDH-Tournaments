import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, type LinkProps } from 'react-router-dom';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import type { Round } from '@/domain/types';
import { centerStep } from '@/lib/centerStep';

/**
 * El camino de las rondas: verde lo terminado, amarillo la que va, punteado lo que falta. Las que
 * ya existen se abren al tocarlas, con `onOpen` o con el enlace de `linkTo`: cada una es un botón.
 */
export function RoundPath({
  rounds,
  planned,
  selectedId,
  onOpen,
  linkTo,
}: {
  rounds: Round[];
  planned: number;
  selectedId?: string;
  onOpen?: (roundId: string) => void;
  linkTo?: (roundId: string) => Pick<LinkProps, 'to' | 'state'>;
}) {
  const { t } = useTranslation();
  const track = useRef<HTMLOListElement>(null);
  const total = Math.max(planned, rounds.length);
  const many = total > 4;
  useEffect(() => centerStep(track.current), [selectedId, total]);
  return (
    <ol
      className={`step-path round-path${many ? ' is-many' : ''}`}
      ref={track}
      aria-label={t('app.public.rounds')}
    >
      {Array.from({ length: total }, (_, index) => {
        const round = rounds[index];
        const done = round?.status === 'completada';
        const selected = round !== undefined && round.id === selectedId;
        const state = done ? 'done' : round ? 'now' : 'next';
        // Con muchas rondas solo una lleva su nombre: la abierta o, si no hay, la que va.
        const named = selected || (!selectedId && state === 'now');
        const number = round?.number ?? index + 1;
        const content = (
          <>
            <span className="step-path__dot" aria-hidden>
              {done ? <Check /> : index + 1}
            </span>
            <span className="step-path__label">
              <strong>
                {many && !named ? (
                  <>
                    <span aria-hidden>{number}</span>
                    <span className="sr-only">{t('app.common.round', { number })}</span>
                  </>
                ) : (
                  t('app.common.round', { number })
                )}
              </strong>
              <small>
                {round?.status === 'activa' ? (
                  <RoundTimer round={round} compact />
                ) : (
                  t(
                    done
                      ? 'app.tournament.roundPath.done'
                      : round
                        ? 'app.common.draft'
                        : 'app.tournament.roundPath.upcoming',
                  )
                )}
              </small>
            </span>
          </>
        );
        const current = selected ? 'step' : undefined;
        return (
          <li
            key={round?.id ?? index}
            className={`is-${state}${selected ? ' is-selected' : ''}${named ? ' is-named' : ''}`}
          >
            {round && linkTo ? (
              <Link {...linkTo(round.id)} aria-current={current}>
                {content}
              </Link>
            ) : round && onOpen ? (
              <button type="button" aria-current={current} onClick={() => onOpen(round.id)}>
                {content}
              </button>
            ) : (
              <div aria-current={current}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
