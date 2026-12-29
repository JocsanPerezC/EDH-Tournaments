import type { LandColor } from '@/lib/appearance/background';

/**
 * Piezas de los paisajes de fondo, dibujadas sobre un lienzo de 1200 × 600. Cada pieza devuelve
 * sus capas y `landscapes.ts` las ordena de atrás hacia adelante. Los suelos siguen por debajo
 * del lienzo para tapar lo que quede detrás de la barra inferior en celular.
 */

/** Color de una capa: un tono (0 cielo, 1 astro, 2 a 4 suelo, 5 trazo) o uno propio. Ver landscapes.css. */
export type Ink =
  `${LandColor | 'C'}${0 | 1 | 2 | 3 | 4 | 5}` | 'snow' | 'lava' | 'bolt' | 'island' | 'smoke';
export type Layer = { d: string; ink: Ink; stroke?: boolean };
type Point = [x: number, y: number];
type Hill = { d: string; at: (x: number) => number };

const FLOOR = 'V760H-60Z';
const n = (value: number) => Math.round(value * 10) / 10;

export const fill = (shape: string | Hill, ink: Ink): Layer => ({
  d: typeof shape === 'string' ? shape : shape.d,
  ink,
});
export const line = (d: string, ink: Ink): Layer => ({ d, ink, stroke: true });

// Cielo
export const disc = (x: number, y: number, r: number) =>
  `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
export const sun = (color: LandColor | 'C', x: number, y: number, r: number) =>
  fill(disc(x, y, r), `${color}1`);
export const moon = (color: LandColor, x: number, y: number, r: number) =>
  fill(
    `M${x} ${y - r}A${r} ${r} 0 1 0 ${x + r} ${y + r * 0.35}A${n(r * 0.86)} ${n(r * 0.86)} 0 0 1 ${x} ${y - r}Z`,
    `${color}1`,
  );
export function sunRays(x: number, y: number, r: number) {
  let d = '';
  for (let i = 0; i < 13; i++) {
    const angle = Math.PI + (Math.PI * i) / 12;
    const [cos, sin, end] = [Math.cos(angle), Math.sin(angle), i % 2 ? 1.42 : 1.62];
    d += `M${n(x + cos * r * 1.22)} ${n(y + sin * r * 1.22)}L${n(x + cos * r * end)} ${n(y + sin * r * end)}`;
  }
  return d;
}
export const cloud = (x: number, y: number, s: number) =>
  `M${x - 78 * s} ${y}a${28 * s} ${28 * s} 0 0 1 ${22 * s} ${-44 * s}a${42 * s} ${42 * s} 0 0 1 ${76 * s} ${-12 * s}a${32 * s} ${32 * s} 0 0 1 ${44 * s} ${56 * s}Z`;
export const bolt = (x: number, y: number, s: number) =>
  `M${x} ${y}l${-34 * s} ${66 * s}h${24 * s}l${-20 * s} ${58 * s}l${56 * s} ${-78 * s}h${-26 * s}l${22 * s} ${-46 * s}Z`;
export const rainbow = (): Layer[] =>
  (['R4', 'W1', 'G4', 'U4', 'B4'] as const).map((ink, i) => {
    const outer = 330 - i * 22;
    const inner = outer - 23;
    return fill(
      `M${600 - outer} 500A${outer} ${outer} 0 0 1 ${600 + outer} 500H${600 + inner}A${inner} ${inner} 0 0 0 ${600 - inner} 500Z`,
      ink,
    );
  });

// Suelos
/** Lomas de ancho `width` y altura `rise`; `at(x)` da la altura del suelo en ese punto. */
export function hill(y: number, rise: number, start: number, width: number): Hill {
  // La onda se repite cada dos lomas: empezar antes del borde evita una esquina cortada.
  const period = 2 * width;
  const from = start > -60 ? start - period * Math.ceil((start + 60) / period) : start;
  let d = `M${from} ${y}q${width / 2} ${-rise} ${width} 0`;
  for (let x = from + width; x < 1260; x += width) d += `t${width} 0`;
  return {
    d: d + FLOOR,
    at: (x) => {
      const position = (x - from) / width;
      const index = Math.floor(position);
      const along = position - index;
      return y + (index % 2 ? 2 : -2) * rise * along * (1 - along);
    },
  };
}
export function waves(y: number, r: number, start: number) {
  let d = `M${start} ${y}`;
  for (let x = start; x < 1260; x += r * 2) d += `q${r} ${n(-r * 0.75)} ${r * 2} 0`;
  return d + FLOOR;
}
export const sea = (y: number) => [
  fill(waves(y, 34, -40), 'U3'),
  fill(waves(y + 58, 46, -70), 'U4'),
];
/** Cordillera por sus picos y valles; `snow` es la nieve de los picos. */
export function ridge(y: number, points: Point[]) {
  let snow = '';
  points.forEach(([x, top], i) => {
    const [left, right] = [points[i - 1], points[i + 1]];
    if (!left || !right || top > left[1] || top > right[1]) return;
    const depth = 46 / Math.max(right[1] - top, left[1] - top, 60);
    const [lx, ly] = [x + (left[0] - x) * depth, top + (left[1] - top) * depth];
    const [rx, ry] = [x + (right[0] - x) * depth, top + (right[1] - top) * depth];
    snow += `M${x} ${top}L${n(rx)} ${n(ry)}L${n(x + (rx - x) * 0.4)} ${n(ry - 9)}L${x} ${n(Math.max(ly, ry) + 10)}L${n(x + (lx - x) * 0.4)} ${n(ly - 9)}L${n(lx)} ${n(ly)}Z`;
  });
  const top = points.map(([x, py]) => `L${x} ${py}`).join('');
  return { d: `M-60 ${y}${top}L1260 ${y}${FLOOR}`, snow };
}
const PEAKS: Point[] = [
  ...([
    [120, 300],
    [250, 420],
    [420, 230],
    [570, 400],
  ] as Point[]),
  ...([
    [740, 260],
    [880, 410],
    [1040, 290],
  ] as Point[]),
];
const FOOTHILLS: Point[] = [
  ...([
    [60, 360],
    [220, 470],
    [380, 370],
    [540, 480],
  ] as Point[]),
  ...([
    [690, 350],
    [860, 470],
    [1010, 380],
    [1130, 470],
  ] as Point[]),
];
export function mountains(snowy = false): Layer[] {
  const { d, snow } = ridge(440, PEAKS);
  return snowy ? [fill(d, 'R2'), fill(snow, 'snow')] : [fill(d, 'R2')];
}
export const foothills = (y: number, ink: Ink, dx = 0, dy = 0) =>
  fill(
    ridge(
      y,
      FOOTHILLS.map(([x, py]) => [x + dx, py + dy]),
    ).d,
    ink,
  );
export const wasteland = () => [
  fill(`M-60 470L180 440L330 470L560 446L760 474L980 442L1260 468${FLOOR}`, 'C2'),
  fill(`M-60 520L240 498L420 530L700 500L900 532L1260 506${FLOOR}`, 'C3'),
  line('M300 560l60 -18l48 22l70 -14M640 566l54 -22l60 18l44 -16M960 562l66 -16l50 20', 'C5'),
];
export const headland = () => fill(`M620 520V452Q700 392 820 398T1260 380V760H620Z`, 'W4');
export const island = (x: number, y: number) =>
  fill(
    `M${x - 210} ${y}Q${x - 150} ${y - 66} ${x - 70} ${y - 60}Q${x} ${y - 122} ${x + 80} ${y - 62}Q${x + 160} ${y - 56} ${x + 210} ${y}Z`,
    'island',
  );

// Plantas
const PINE_SIZES = [1, 0.76, 1.12, 0.86, 0.95];
const pineRow = (y: number, height: number, step: number, from: number, to: number) => {
  let d = '';
  for (let x = from, i = 0; x < to; x += step, i++) {
    const h = height * PINE_SIZES[i % 5];
    const w = h * 0.3;
    d += `M${x} ${n(y - h)}L${n(x + w * 0.7)} ${n(y - h * 0.5)}H${n(x + w * 0.4)}L${n(x + w)} ${y}H${n(x - w)}L${n(x - w * 0.4)} ${n(y - h * 0.5)}H${n(x - w * 0.7)}Z`;
  }
  return d;
};
/** Bosque de lado a lado, con su suelo. */
export const pines = (y: number, height: number, step: number, from: number, ink: Ink) =>
  fill(`M-60 ${y - 6}H1260${FLOOR}${pineRow(y, height, step, from, 1240)}`, ink);
/** Pinos grandes en las orillas, con el centro despejado. */
export const shorePines = (y: number, height: number, step: number, from: number, to: number) =>
  fill(
    pineRow(y, height, step, from, to) +
      pineRow(y, 190, 98, 845, 1240) +
      pineRow(y, 170, 90, 20, 200),
    'G4',
  );
/** Loma sembrada de trigo. */
export function wheatField(y: number, rise: number, start: number, width: number, step = 40) {
  const ground = hill(y, rise, start, width);
  let wheat = '';
  for (let x = 20, i = 0; x < 1200; x += step, i++)
    wheat += `M${x} ${n(ground.at(x) + 2 + ((i * 7) % 6))}q4 -22 1 -44m0 10l-8 -9m8 9l8 -9m-8 20l-9 -9m9 9l9 -9`;
  return [fill(ground, 'W4'), line(wheat, 'W5')];
}
const deadTree = (x: number, y: number, s: number) =>
  `M${x} ${n(y)}q${n(3 * s)} ${n(-40 * s)} 0 ${n(-84 * s)}m${n(s)} ${n(40 * s)}q${n(20 * s)} ${n(-10 * s)} ${n(26 * s)} ${n(-36 * s)}m${n(-26 * s)} ${n(18 * s)}q${n(-20 * s)} ${n(-8 * s)} ${n(-28 * s)} ${n(-32 * s)}m${n(42 * s)} ${n(22 * s)}l${n(20 * s)} ${n(-6 * s)}`;
export const deadTrees = (ground: Hill, trees: [x: number, size: number][]) =>
  line(trees.map(([x, size]) => deadTree(x, ground.at(x) + 4, size)).join(''), 'B5');
/** Loma del pantano con árboles secos. */
export const swamp = (ground: Hill, ink: Ink, trees: [x: number, size: number][]) => [
  fill(ground, ink),
  deadTrees(ground, trees),
];
export const palm = (x: number, y: number) =>
  line(
    `M${x} ${y}q-6 -44 10 -78m0 0q-30 -14 -46 10m46 -10q28 -16 48 6m-48 -6q-14 -26 -40 -18m40 18q16 -24 40 -14`,
    'U5',
  );
export const tree = (ground: Hill, x: number, s: number, trunk: Ink) => {
  const y = ground.at(x);
  return [
    fill(
      `M${n(x - 13 * s)} ${n(y + 6)}q${n(9 * s)} ${n(-60 * s)} ${n(5 * s)} ${n(-110 * s)}h${n(16 * s)}q${n(-4 * s)} ${n(50 * s)} ${n(5 * s)} ${n(110 * s)}Z`,
      trunk,
    ),
    fill(
      disc(x, y - 150 * s, 58 * s) +
        disc(x - 58 * s, y - 118 * s, 40 * s) +
        disc(x + 58 * s, y - 118 * s, 42 * s),
      'G4',
    ),
  ];
};
export function mushrooms(ground: Hill, items: [x: number, size: number][]) {
  const at = (x: number) => ground.at(x) + 8;
  const stem = ([x, s]: [number, number]) =>
    `M${n(x - 6 * s)} ${n(at(x) + 4)}q${n(4 * s)} ${n(-26 * s)} ${s} ${n(-46 * s)}h${10 * s}q${n(-3 * s)} ${20 * s} ${s} ${n(46 * s)}Z`;
  const cap = ([x, s]: [number, number]) =>
    `M${n(x - 36 * s)} ${n(at(x) - 42 * s)}q${n(36 * s)} ${n(-62 * s)} ${n(72 * s)} 0q${n(-36 * s)} ${n(14 * s)} ${n(-72 * s)} 0Z`;
  return [fill(items.map(stem).join(''), 'snow'), fill(items.map(cap).join(''), 'G5')];
}
export const lilyPads = (pads: [x: number, y: number, size: number][]) =>
  fill(
    pads
      .map(
        ([x, y, s]) =>
          `M${x} ${y}L${n(x + 38 * s)} ${n(y - 9 * s)}A${n(42 * s)} ${n(13 * s)} 0 1 0 ${n(x + 42 * s)} ${n(y + 3 * s)}Z`,
      )
      .join(''),
    'G5',
  );

// Lo que distingue a cada combinación
export function volcano(x: number, y: number, height: number, ink: Ink) {
  const top = y - height;
  return [
    fill(
      disc(x - 14, top - 34, 24) + disc(x + 18, top - 62, 32) + disc(x + 62, top - 92, 22),
      'smoke',
    ),
    fill(
      `M${x - 230} ${y}Q${x - 90} ${n(y - height * 0.35)} ${x - 48} ${top}H${x + 48}Q${x + 90} ${n(y - height * 0.35)} ${x + 230} ${y}Z`,
      ink,
    ),
    fill(
      `M${x - 48} ${top}H${x + 48}L${x + 62} ${top + 42}q-10 26 -22 4q-10 -16 -18 12q-6 62 -20 62q-14 0 -18 -56q-8 -24 -20 -2q-10 14 -24 -18Z`,
      'lava',
    ),
  ];
}
export const lighthouse = (x: number, y: number) => [
  fill(
    `M${x - 20} ${y}L${x - 13} ${y - 118}H${x + 13}L${x + 20} ${y}ZM${x - 19} ${y - 118}h38v-8h-38ZM${x - 10} ${y - 126}v-20h20v20ZM${x - 16} ${y - 146}L${x} ${y - 164}L${x + 16} ${y - 146}Z`,
    'snow',
  ),
  fill(
    `M${x - 18.2} ${y - 30}L${x - 16.3} ${y - 62}H${x + 16.3}L${x + 18.2} ${y - 30}ZM${x - 14.6} ${y - 90}L${x - 13.4} ${y - 112}H${x + 13.4}L${x + 14.6} ${y - 90}Z`,
    'U5',
  ),
];
export function ruins(y: number) {
  const column = (x: number, height: number, broken = false) =>
    `M${x - 15} ${y + 26}V${y - height}${broken ? 'l10 -12l8 10l12 -16' : 'h30'}V${y + 26}Z` +
    (broken ? '' : `M${x - 23} ${y - height}h46v-13h-46Z`) +
    `M${x - 23} ${y - 6}h46v44h-46Z`;
  const pediment = `M388 ${y - 163}L505 ${y - 212}L622 ${y - 163}Z`;
  return fill(
    [420, 505, 590].map((x) => column(x, 150)).join('') +
      pediment +
      column(705, 92, true) +
      column(790, 54, true),
    'B3',
  );
}
export const castle = (x: number, y: number) =>
  fill(
    `M${x - 66} ${y}v-74h12v-12h12v12h12v-12h12v12h36v-12h12v12h12v-12h12v12h12v74ZM${x - 20} ${y - 60}v-86l20 -30l20 30v86ZM${x - 72} ${y - 84}l18 -34l18 34ZM${x + 36} ${y - 84}l18 -34l18 34Z`,
    'snow',
  );
export const spires = (y: number) =>
  fill(`M420 ${y}l16 -190l16 190ZM470 ${y}l24 -262l24 262ZM536 ${y}l15 -160l15 160Z`, 'B4');
export function banners(ground: Hill, items: [x: number, height: number][]) {
  const base = (x: number) => ground.at(x) + 4;
  return [
    line(items.map(([x, h]) => `M${x} ${n(base(x))}V${n(base(x) - h)}`).join(''), 'B5'),
    fill(
      items.map(([x, h]) => `M${x + 2} ${n(base(x) - h)}h46l-13 17l13 17h-46Z`).join(''),
      'lava',
    ),
  ];
}
export const reflection = (x: number, y: number) =>
  line(
    `M${x - 60} ${y}h120M${x - 36} ${y + 18}h84M${x - 50} ${y + 36}h64M${x - 14} ${y + 54}h46`,
    'B1',
  );
export function floatingRocks() {
  const rock = (x: number, y: number, s: number) =>
    `M${n(x - 54 * s)} ${y}l${n(22 * s)} ${n(-34 * s)}h${n(62 * s)}l${n(26 * s)} ${n(30 * s)}l${n(-34 * s)} ${n(66 * s)}l${n(-30 * s)} ${n(26 * s)}l${n(-32 * s)} ${n(-44 * s)}Z`;
  return [
    fill(
      rock(440, 270, 1.1) + rock(590, 350, 0.6) + rock(900, 380, 0.8) + rock(170, 350, 0.8),
      'C3',
    ),
    fill(
      'M400 233h50l-20 38l-49 -3ZM576 330h22l-9 17l-21 -1ZM885 353h29l-13 24l-28 -2ZM155 323h29l-13 24l-28 -2Z',
      'C2',
    ),
  ];
}
