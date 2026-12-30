import { prefersReducedMotion } from '@/lib/appearance/motion';

/**
 * Movimiento de las pantallas: lo que aparece sale del punto que se tocó. Usa `translate`,
 * `rotate` y `scale` para no pisar el `transform` que ya tenga cada pieza, y no hace nada con
 * movimiento reducido. El estándar está en `docs/design-system.md`.
 */
type Point = { x: number; y: number };

const DEAL = 'cubic-bezier(.2,.85,.25,1)';
/** Lo que todavía está cargando: se reparte cuando llegan los datos, no el esqueleto. */
const LOADING = '.app-skeleton, .app-loading-note';
const CONTROLS =
  'button, input, select, textarea, label, .app-button, [role="tablist"], [aria-hidden="true"]';

let lastTap: (Point & { at: number }) | undefined;

/** Recuerda dónde se tocó por última vez. Se llama al arrancar la app. */
export function watchTaps() {
  window.addEventListener(
    'click',
    (event) => {
      const at = performance.now();
      // Con el teclado no hay coordenadas: cuenta el centro de lo que se activó.
      if (event.detail === 0 && event.target instanceof Element) {
        const box = event.target.getBoundingClientRect();
        lastTap = { x: box.left + box.width / 2, y: box.top + box.height / 2, at };
      } else lastTap = { x: event.clientX, y: event.clientY, at };
    },
    true,
  );
}

const still = () => prefersReducedMotion() || typeof Element.prototype.animate !== 'function';
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

function play(element: Element, from: Keyframe, options: KeyframeAnimationOptions) {
  return element.animate([from, {}], { fill: 'backwards', ...options });
}

/** Las tarjetas a la vista: superficies con borde y esquinas, sin entrar en ellas. */
function visibleCards(root: Element, scrolled: number, limit = 6) {
  const cards: HTMLElement[] = [];
  const search = (parent: Element) => {
    for (const child of parent.children) {
      if (cards.length >= limit) return;
      if (!(child instanceof HTMLElement) || child.matches(CONTROLS)) continue;
      const box = child.getBoundingClientRect();
      if (!box.height || box.top + scrolled > window.innerHeight) continue;
      const style = getComputedStyle(child);
      const isCard =
        box.height >= 56 &&
        parseFloat(style.borderTopWidth) >= 1 &&
        parseFloat(style.borderTopLeftRadius) > 0;
      if (!isCard) search(child);
      else if (!child.matches(LOADING) && !child.querySelector(LOADING)) cards.push(child);
    }
  };
  search(root);
  return cards;
}

/** Reparte las tarjetas desde el punto tocado, una tras otra. */
function deal(cards: HTMLElement[], scrolled = 0) {
  const from = lastTap ?? { x: window.innerWidth / 2, y: window.innerHeight };
  return cards.map((card, index) => {
    const box = card.getBoundingClientRect();
    const x = clamp((from.x - box.left - box.width / 2) * 0.22, 160);
    const y = clamp((from.y - box.top - scrolled - box.height / 2) * 0.22, 70);
    // Una pieza ancha gira menos: con los mismos grados, sus esquinas se irían muy lejos.
    const turn = Math.min(3, 1200 / box.width) * (index % 2 ? 1 : -1);
    return play(
      card,
      { opacity: 0, translate: `${x}px ${y}px`, rotate: `${turn}deg`, scale: '0.96' },
      { duration: 230, delay: index * 35, easing: DEAL },
    );
  });
}

let shownScreen: string | undefined;
/** La pantalla que se abrió sin tarjetas porque sus datos no han llegado. */
let waitingScreen: string | undefined;

/**
 * Entrada de una pantalla con sesión. No anima la primera de la visita ni al volver con Atrás
 * (`back`), donde el navegador recupera la posición. Devuelve cómo dejar de esperar los datos.
 */
export function enterScreen(main: HTMLElement, path: string, back: boolean) {
  const first = shownScreen === undefined;
  if (shownScreen === path && waitingScreen !== path) return;
  shownScreen = path;
  waitingScreen = undefined;
  if (first || back || still()) return;
  const dealNow = () => {
    // `ScrollToTop` lleva la página arriba después: las posiciones cuentan desde ahí.
    const cards = visibleCards(main, window.scrollY);
    if (!cards.length) return false;
    waitingScreen = undefined;
    // Sin recorte, una tarjeta que llega de abajo le pondría una barra de scroll a la página.
    main.style.overflow = 'clip';
    void Promise.allSettled(deal(cards, window.scrollY).map((card) => card.finished)).then(() => {
      main.style.overflow = '';
    });
    return true;
  };
  if (dealNow() || !main.querySelector(LOADING)) return;

  waitingScreen = path;
  const observer = new MutationObserver(() => {
    if (dealNow() || !main.querySelector(LOADING)) stop();
  });
  const giveUp = () => {
    waitingScreen = undefined;
    stop();
  };
  const timer = window.setTimeout(giveUp, 6000);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timer);
    window.removeEventListener('pointerdown', giveUp);
  }
  observer.observe(main, { childList: true, subtree: true });
  // Si ya se está usando la pantalla, nada se mueve.
  window.addEventListener('pointerdown', giveUp);
  return stop;
}

const SLIDE_MS = 260;
const marks = new Map<string, Point & { from: Point; start: number }>();

/**
 * Desliza la marca de la opción activa desde la anterior. Cada pantalla monta su propio menú: si
 * cambia a medio camino, la marca nueva sigue donde iba la otra.
 */
export function slideMark(mark: HTMLElement) {
  const nav = mark.closest('nav');
  const box = mark.getBoundingClientRect();
  if (!nav || !box.width) return;
  const frame = nav.getBoundingClientRect();
  const x = box.left - frame.left + nav.scrollLeft;
  const y = box.top - frame.top;
  const key = nav.classList[0];
  const now = performance.now();
  const last = marks.get(key);
  const same = last && Math.abs(last.x - x) < 3 && Math.abs(last.y - y) < 3;
  if (same && now - last.start >= SLIDE_MS) return;
  const move = same ? last : { x, y, from: last ?? { x, y }, start: now };
  marks.set(key, move);
  if (!last || still()) return;
  const icon = mark.parentElement?.querySelector('svg');
  const moves = [
    play(
      mark,
      { translate: `${move.from.x - x}px ${move.from.y - y}px` },
      { duration: SLIDE_MS, easing: 'cubic-bezier(.3,1.25,.5,1)' },
    ),
    icon &&
      play(
        icon,
        { translate: '0 5px', scale: '0.86' },
        { duration: SLIDE_MS, easing: 'cubic-bezier(.3,1.8,.5,1)' },
      ),
  ];
  for (const animation of moves) if (animation) animation.currentTime = now - move.start;
}

/** Una ventana sale del botón que la abre; si nada se acaba de tocar, crece en su sitio. */
export function openFromTap(panel: HTMLElement, veil: HTMLElement) {
  if (still()) return;
  play(veil, { opacity: 0 }, { duration: 160, easing: 'ease-out' });
  const box = panel.getBoundingClientRect();
  const tap = lastTap && performance.now() - lastTap.at < 1000 ? lastTap : undefined;
  const x = tap ? (tap.x - box.left - box.width / 2) * 0.6 : 0;
  const y = tap ? (tap.y - box.top - box.height / 2) * 0.6 : 0;
  play(
    panel,
    {
      opacity: 0,
      translate: `${x}px ${y}px`,
      scale: tap ? '0.4' : '0.9',
      rotate: tap ? '-6deg' : '0deg',
    },
    { duration: 260, easing: 'cubic-bezier(.25,1.15,.4,1)' },
  );
}

/** Al pasar de una ronda a otra, cada jugador sale del centro de su mesa. */
export function dealRound(sheet: HTMLElement, forward: boolean) {
  if (still()) return;
  const seats = sheet.querySelectorAll<HTMLElement>('.pod-board li');
  // Una ronda en borrador todavía no tiene mesas: se reparten sus tarjetas.
  if (!seats.length) return void deal(visibleCards(sheet, 0));
  for (const seat of seats) {
    const turn = Number(getComputedStyle(seat).getPropertyValue('--turn')) || 0;
    play(
      seat,
      { opacity: 0, translate: '0 var(--from)', rotate: forward ? '-30deg' : '30deg' },
      { duration: 300, delay: turn * 50, easing: DEAL },
    );
  }
}

const PODIUMS_KEY = 'torneos-tcg.podiums';

/** Final del torneo: suben el tercero, el segundo y el primero, y cae la corona. Una sola vez. */
export function raisePodium(podium: HTMLElement, tournamentId: string) {
  try {
    const seen = sessionStorage.getItem(PODIUMS_KEY)?.split(' ') ?? [];
    if (seen.includes(tournamentId)) return;
    sessionStorage.setItem(PODIUMS_KEY, [...seen, tournamentId].join(' '));
  } catch {
    return; // Sin almacenamiento no se sabe si ya se vio.
  }
  if (still()) return;
  const start = 200;
  const places = [...podium.children].reverse();
  places.forEach((place, index) =>
    play(
      place,
      { opacity: 0, translate: '0 90px' },
      { duration: 380, delay: start + index * 150, easing: 'cubic-bezier(.25,1.2,.4,1)' },
    ),
  );
  podium
    .querySelectorAll('.standings-podium__crown')
    .forEach((crown) =>
      play(
        crown,
        { opacity: 0, translate: '0 -60px', rotate: '-28deg' },
        { duration: 460, delay: start + 620, easing: 'cubic-bezier(.3,1.6,.5,1)' },
      ),
    );
}
