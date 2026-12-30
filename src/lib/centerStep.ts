/** Deja a la vista el paso abierto de un camino que no cabe entero, sin mover la página. */
export function centerStep(list: HTMLElement | null) {
  const step = list?.querySelector<HTMLElement>(':scope > .is-selected') ?? list?.lastElementChild;
  if (list && step instanceof HTMLElement)
    list.scrollLeft = step.offsetLeft - (list.clientWidth - step.offsetWidth) / 2;
}
