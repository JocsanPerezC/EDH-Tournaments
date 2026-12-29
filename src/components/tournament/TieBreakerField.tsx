import { useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Droplets,
  Lock,
  Plus,
  Shield,
  Swords,
  Timer,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  activeTieBreakers,
  moveTieBreaker,
  TIE_BREAKERS,
  type TieBreaker,
} from '@/domain/tieBreakers';
import { prefersReducedMotion } from '@/lib/appearance/motion';
import i18n from '@/i18n';

const icons: Record<TieBreaker, LucideIcon> = {
  kills: Swords,
  opponents: Shield,
  time: Timer,
  firstBlood: Droplets,
};
const nameOf = (item: TieBreaker) => i18n.t(`app.tieBreakers.names.${item}`);
/** Dentro de una frase: «Agregar tiempo de victoria». */
const inSentence = (item: TieBreaker) => nameOf(item).toLocaleLowerCase(i18n.language);

/**
 * Orden de desempate: lo fijo arriba y, debajo, solo los criterios que se usan, con flechas para
 * ordenarlos. Los demás esperan en «Agregar», también los que aún no se anotan: `onChange` avisa cuál
 * se agregó o se quitó, para anotarlo o dejar de hacerlo. `locked` lo deja de solo lectura y dice por qué.
 */
export function TieBreakerField({
  value,
  tracksKills,
  tracksFirstBlood,
  onChange,
  locked,
  note,
}: {
  value: TieBreaker[];
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  onChange: (next: TieBreaker[], change?: { item: TieBreaker; used: boolean }) => void;
  locked?: string;
  note?: string;
}) {
  const visible = activeTieBreakers({ tracksKills, tracksFirstBlood, tieBreakers: value });
  const free = TIE_BREAKERS.filter((item) => !visible.includes(item));
  const root = useRef<HTMLFieldSetElement>(null);
  const tops = useRef(new Map<string, number>());
  const nextFocus = useRef<string>(undefined);
  const [status, setStatus] = useState('');

  // Cada fila se desliza desde donde estaba, y el foco sigue al criterio agregado o quitado.
  useLayoutEffect(() => {
    const before = tops.current;
    tops.current = new Map();
    for (const row of root.current?.querySelectorAll<HTMLElement>('li') ?? []) {
      const key = row.dataset.item!;
      tops.current.set(key, row.offsetTop);
      const moved = (before.get(key) ?? row.offsetTop) - row.offsetTop;
      if (moved && !prefersReducedMotion())
        row.animate?.([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], {
          duration: 220,
          easing: 'ease-out',
        });
    }
    if (nextFocus.current)
      root.current?.querySelector<HTMLElement>(`[data-focus="${nextFocus.current}"]`)?.focus();
    nextFocus.current = undefined;
  });

  const move = (item: TieBreaker, step: -1 | 1) => {
    const place = visible.indexOf(item) + step;
    if (!visible[place]) return;
    onChange(moveTieBreaker(value, visible, item, step));
    setStatus(i18n.t('app.tieBreakers.moved', { name: nameOf(item), place: place + 1 }));
  };
  const add = (item: TieBreaker) => {
    nextFocus.current = `remove-${item}`;
    onChange([...value.filter((other) => other !== item), item], { item, used: true });
    setStatus(i18n.t('app.tieBreakers.added', { name: nameOf(item) }));
  };
  const remove = (item: TieBreaker) => {
    nextFocus.current = `add-${item}`;
    onChange(
      value.filter((other) => other !== item),
      { item, used: false },
    );
    setStatus(i18n.t('app.tieBreakers.removed', { name: nameOf(item) }));
  };

  return (
    <fieldset className="tie-breakers" ref={root}>
      <legend>{i18n.t('app.tieBreakers.title')}</legend>
      <p className="tie-breakers__fixed">
        <Lock aria-hidden />
        <span>
          <strong>{i18n.t('app.tieBreakers.fixed')}</strong>
          <small>{i18n.t('app.tieBreakers.fixedHelp')}</small>
        </span>
      </p>
      {visible.length > 0 ? (
        <ol>
          {visible.map((item, index) => {
            const Icon = icons[item];
            const name = inSentence(item);
            return (
              <li key={item} data-item={item}>
                <b aria-hidden>{index + 1}</b>
                <Icon aria-hidden />
                <span>
                  <strong>{nameOf(item)}</strong>
                  <small>{i18n.t(`app.tieBreakers.hints.${item}`)}</small>
                </span>
                {!locked && (
                  <span className="tie-breakers__actions">
                    {visible.length > 1 && (
                      <>
                        {/* En los extremos no se deshabilitan: perderían el foco al llegar ahí. */}
                        <button
                          type="button"
                          aria-label={i18n.t('app.tieBreakers.up', { name })}
                          title={i18n.t('app.tieBreakers.up', { name })}
                          aria-disabled={index === 0}
                          onClick={() => move(item, -1)}
                        >
                          <ChevronUp aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label={i18n.t('app.tieBreakers.down', { name })}
                          title={i18n.t('app.tieBreakers.down', { name })}
                          aria-disabled={index === visible.length - 1}
                          onClick={() => move(item, 1)}
                        >
                          <ChevronDown aria-hidden />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="is-danger"
                      data-focus={`remove-${item}`}
                      aria-label={i18n.t('app.tieBreakers.remove', { name })}
                      title={i18n.t('app.tieBreakers.remove', { name })}
                      onClick={() => remove(item)}
                    >
                      <X aria-hidden />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p>{i18n.t('app.tieBreakers.none')}</p>
      )}
      {locked ? (
        <p>{locked}</p>
      ) : (
        <>
          {free.length > 0 && (
            <div className="win-method-chips">
              {free.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="win-method-chip rule-chip tie-breakers__add"
                  data-focus={`add-${item}`}
                  onClick={() => add(item)}
                >
                  <Plus aria-hidden />
                  {i18n.t('app.tieBreakers.add', { name: inSentence(item) })}
                </button>
              ))}
            </div>
          )}
          {note && <p>{note}</p>}
        </>
      )}
      <span className="sr-only" role="status">
        {status}
      </span>
    </fieldset>
  );
}
