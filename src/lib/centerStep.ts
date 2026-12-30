/** Deja a la vista el paso abierto de un camino que no cabe entero, sin mover la página. */
export function centerStep(list: HTMLElement | null) {
  const find = (state: string) => list?.querySelector(':scope > .is-' + state);
  const step = find('selected') ?? find('now') ?? find('next') ?? list?.lastElementChild;
  if (list && step instanceof HTMLElement)
    list.scrollLeft = step.offsetLeft - (list.clientWidth - step.offsetWidth) / 2;
}
