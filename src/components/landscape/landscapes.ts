import type { LandColor } from '@/lib/appearance/background';
import {
  banners,
  bolt,
  castle,
  cloud,
  disc,
  fill,
  floatingRocks,
  foothills,
  headland,
  hill,
  island,
  type Layer,
  lighthouse,
  lilyPads,
  line,
  moon,
  mountains,
  mushrooms,
  palm,
  pines,
  rainbow,
  reflection,
  ridge,
  ruins,
  sea,
  shorePines,
  spires,
  sun,
  sunRays,
  swamp,
  tree,
  volcano,
  wasteland,
  waves,
  wheatField,
} from '@/components/landscape/landscapeShapes';

export type Landscape = { sky: LandColor | 'C'; layers: Layer[] };

/** Escena con el cielo de un color y sus capas, de atrás hacia adelante. */
const scene = (sky: Landscape['sky'], ...layers: (Layer | Layer[])[]): Landscape => ({
  sky,
  layers: layers.flat(),
});
/** Orilla del mar al frente de la escena. */
const shore = (y: number) => fill(waves(y, 42, -70), 'U4');

/** Un paisaje por combinación (las claves de `LANDSCAPES`): cada color aporta su tierra. */
const SCENES: Record<string, () => Landscape> = {
  C: () => scene('C', sun('C', 760, 290, 46), floatingRocks(), wasteland()),

  // Un color: las tierras básicas
  W: () =>
    scene(
      'W',
      sun('W', 790, 310, 62),
      fill(hill(430, 60, -60, 420), 'W2'),
      fill(hill(480, 46, -260, 460), 'W3'),
      wheatField(545, 40, -100, 380),
    ),
  U: () => scene('U', sun('U', 440, 310, 50), island(740, 470), palm(740, 376), sea(470)),
  B: () =>
    scene(
      'B',
      sun('B', 640, 300, 54),
      fill(hill(440, 70, -200, 380), 'B2'),
      swamp(hill(500, 44, -60, 340), 'B3', [
        [150, 1.4],
        [420, 1.5],
        [800, 1.6],
        [900, 0.9],
        [1080, 1.3],
      ]),
      fill(hill(556, 34, -160, 360), 'B4'),
    ),
  R: () =>
    scene(
      'R',
      sun('R', 578, 280, 50),
      mountains(true),
      foothills(520, 'R3'),
      fill(
        ridge(570, [
          [180, 510],
          [380, 560],
          [620, 505],
          [860, 562],
          [1040, 515],
        ]).d,
        'R4',
      ),
    ),
  G: () =>
    scene(
      'G',
      sun('G', 460, 285, 50),
      pines(450, 120, 58, 10, 'G2'),
      pines(515, 150, 92, 40, 'G3'),
      pines(585, 170, 150, 95, 'G4'),
    ),

  // Dos colores
  WU: () =>
    scene(
      'W',
      sun('W', 470, 300, 58),
      fill(hill(440, 60, -100, 420), 'W2'),
      headland(),
      lighthouse(790, 402),
      sea(505),
    ),
  WB: () =>
    scene(
      'W',
      sun('W', 780, 260, 60),
      fill(disc(794, 252, 52), 'B5'),
      fill(hill(440, 50, -160, 400), 'W3'),
      ruins(500),
      swamp(hill(505, 26, -100, 360), 'B4', [
        [330, 1.2],
        [880, 1.5],
        [1080, 1.3],
        [130, 1.5],
      ]),
      fill(hill(560, 26, 40, 320), 'W4'),
    ),
  WR: () =>
    scene(
      'W',
      sun('R', 600, 440, 120),
      line(sunRays(600, 440, 120), 'R1'),
      fill(
        ridge(520, [
          ...([
            [60, 330],
            [240, 470],
            [370, 360],
            [510, 490],
          ] as [number, number][]),
          ...([
            [700, 485],
            [830, 345],
            [980, 470],
            [1120, 330],
          ] as [number, number][]),
        ]).d,
        'R3',
      ),
      fill(hill(520, 40, -120, 420), 'W3'),
      wheatField(565, 28, -100, 320),
    ),
  WG: () => {
    const meadow = hill(505, 50, 60, 460);
    return scene(
      'G',
      sun('W', 420, 290, 60),
      fill(hill(450, 60, -160, 420), 'G2'),
      fill(meadow, 'G3'),
      tree(meadow, 720, 1.3, 'W5'),
      tree(meadow, 1080, 0.8, 'W5'),
      tree(meadow, 140, 0.8, 'W5'),
      wheatField(560, 30, -100, 380),
    );
  },
  UB: () =>
    scene(
      'B',
      moon('B', 600, 280, 58),
      fill(hill(450, 90, -260, 460), 'B2'),
      swamp(hill(490, 90, 0, 420), 'B4', [
        [330, 1.5],
        [890, 1.3],
        [1050, 1.6],
        [130, 1.2],
      ]),
      sea(500),
      reflection(600, 524),
    ),
  UR: () =>
    scene(
      'U',
      mountains(true),
      foothills(520, 'R4'),
      fill(bolt(590, 226, 1.25), 'bolt'),
      fill(cloud(580, 236, 1.3), 'U4'),
      fill(cloud(850, 200, 0.7) + cloud(240, 190, 0.8), 'U3'),
      sea(505),
    ),
  UG: () =>
    scene(
      'U',
      sun('G', 760, 285, 48),
      pines(455, 120, 60, 16, 'G2'),
      shorePines(500, 210, 88, 300, 520),
      sea(498),
      lilyPads([
        [430, 556, 1.1],
        [620, 534, 0.9],
        [760, 572, 1.2],
        [980, 546, 1],
        [200, 570, 1],
      ]),
      fill(disc(622, 524, 8) + disc(764, 559, 10), 'snow'),
    ),
  BR: () =>
    scene(
      'R',
      foothills(470, 'R2', 70),
      volcano(600, 550, 270, 'R4'),
      swamp(hill(510, 40, -120, 320), 'B4', [
        [130, 1.5],
        [370, 1.4],
        [850, 1.6],
        [1060, 1.2],
      ]),
      fill(hill(562, 26, -20, 280), 'B3'),
    ),
  BG: () => {
    const bog = hill(500, 50, -100, 360);
    return scene(
      'G',
      sun('B', 700, 275, 46),
      pines(450, 130, 64, 10, 'G2'),
      swamp(bog, 'B3', [
        [330, 1.6],
        [860, 1.5],
        [1090, 1.3],
        [110, 1.3],
      ]),
      mushrooms(bog, [
        [480, 1.7],
        [570, 1.1],
        [730, 1.4],
        [960, 1.2],
        [220, 1.3],
      ]),
      fill(hill(560, 32, 40, 340), 'G4'),
    );
  },
  RG: () =>
    scene(
      'R',
      sun('R', 578, 270, 50),
      mountains(),
      foothills(520, 'R4'),
      pines(540, 130, 84, 24, 'G3'),
      pines(592, 150, 142, 70, 'G4'),
    ),

  // Tres colores
  WUB: () =>
    scene(
      'U',
      moon('U', 730, 270, 54),
      fill(hill(440, 60, -80, 400), 'W2'),
      spires(520),
      swamp(hill(490, 60, 620, 440), 'B3', [
        [850, 1.4],
        [1050, 1.1],
      ]),
      sea(505),
    ),
  WUR: () =>
    scene(
      'U',
      sun('W', 578, 260, 62),
      mountains(true),
      fill(cloud(330, 420, 1.1) + cloud(690, 440, 1.3) + cloud(1010, 415, 1.1), 'snow'),
      foothills(540, 'R4', 40, 40),
      wheatField(530, 30, -120, 360, 52),
      shore(562),
    ),
  WUG: () =>
    scene(
      'W',
      sun('W', 440, 280, 58),
      pines(455, 110, 60, 14, 'G2'),
      fill(hill(480, 90, 380, 460), 'G3'),
      castle(640, 448),
      wheatField(520, 30, -120, 320, 46),
      shore(556),
    ),
  WBR: () => {
    const plain = hill(552, 36, -160, 400);
    return scene(
      'R',
      sun('R', 640, 290, 64),
      foothills(470, 'R3'),
      swamp(hill(505, 46, -80, 340), 'B4', [
        [830, 1.5],
        [1070, 1.2],
        [100, 1.3],
      ]),
      wheatField(552, 36, -160, 400, 60),
      banners(plain, [
        [360, 170],
        [470, 130],
        [700, 160],
        [960, 140],
        [210, 140],
      ]),
    );
  },
  WBG: () => {
    const moor = hill(525, 40, -60, 420);
    return scene(
      'W',
      sun('W', 760, 290, 60),
      fill(hill(440, 90, -140, 440), 'W3'),
      fill(hill(490, 60, -340, 440), 'W4'),
      swamp(moor, 'B3', [
        [860, 1.4],
        [1060, 1.2],
        [180, 1.4],
      ]),
      tree(moor, 500, 1.4, 'B5'),
      pines(596, 70, 62, 8, 'G3'),
    );
  },
  WRG: () => {
    const plain = hill(540, 40, -140, 400);
    return scene(
      'G',
      sun('W', 578, 290, 84),
      mountains(),
      pines(510, 120, 76, 20, 'G3'),
      fill(plain, 'W3'),
      tree(plain, 420, 1.25, 'R5'),
      tree(plain, 980, 1, 'R5'),
      wheatField(570, 22, -40, 340),
    );
  },
  UBR: () =>
    scene(
      'B',
      moon('B', 400, 260, 46),
      fill(hill(440, 60, -200, 380), 'B2'),
      volcano(660, 540, 250, 'R4'),
      swamp(hill(505, 50, 20, 360), 'B4', [
        [370, 1.6],
        [880, 1.4],
        [1080, 1.5],
        [130, 1.4],
      ]),
      shore(555),
    ),
  UBG: () =>
    scene(
      'B',
      moon('B', 620, 270, 60),
      pines(455, 140, 66, 14, 'B2'),
      shorePines(505, 200, 100, 290, 500),
      swamp(hill(505, 26, -40, 320), 'B4', [
        [560, 1.1],
        [720, 1.5],
      ]),
      sea(520),
      lilyPads([
        [450, 572, 1.1],
        [640, 552, 0.9],
        [830, 576, 1.1],
        [1060, 560, 1],
        [180, 566, 1],
      ]),
    ),
  URG: () =>
    scene(
      'G',
      sun('U', 578, 270, 48),
      mountains(true),
      foothills(500, 'R3'),
      pines(525, 130, 78, 22, 'G4'),
      sea(530),
    ),
  BRG: () =>
    scene(
      'R',
      foothills(470, 'R2'),
      volcano(560, 540, 270, 'R4'),
      pines(520, 130, 80, 30, 'G3'),
      swamp(hill(560, 36, -80, 300), 'B4', [
        [380, 1.3],
        [780, 1.5],
        [1050, 1.3],
        [120, 1.4],
      ]),
    ),

  // Cuatro colores
  WUBR: () =>
    scene(
      'R',
      sun('R', 578, 270, 56),
      mountains(true),
      swamp(hill(475, 46, -40, 340), 'B4', [
        [340, 1.3],
        [820, 1.5],
        [1060, 1.2],
        [120, 1.3],
      ]),
      wheatField(525, 34, -140, 380, 46),
      sea(550),
    ),
  WUBG: () =>
    scene(
      'W',
      sun('W', 760, 270, 56),
      pines(450, 130, 62, 12, 'G3'),
      swamp(hill(480, 50, -60, 340), 'B4', [
        [380, 1.5],
        [840, 1.4],
        [1070, 1.2],
        [130, 1.3],
      ]),
      wheatField(525, 34, -140, 380, 46),
      sea(550),
    ),
  WURG: () =>
    scene(
      'U',
      sun('W', 578, 270, 60),
      mountains(true),
      pines(490, 110, 66, 18, 'G4'),
      wheatField(520, 36, -100, 360, 46),
      sea(545),
    ),
  WBRG: () =>
    scene(
      'R',
      sun('W', 578, 270, 56),
      mountains(),
      swamp(hill(470, 40, -60, 340), 'B3', [
        [380, 1.3],
        [820, 1.5],
        [1080, 1.2],
        [130, 1.3],
      ]),
      pines(530, 100, 70, 18, 'G4'),
      wheatField(565, 28, -100, 340),
    ),
  UBRG: () =>
    scene(
      'B',
      moon('B', 380, 250, 44),
      volcano(620, 540, 270, 'R3'),
      swamp(hill(480, 50, -40, 340), 'B3', [
        [330, 1.3],
        [880, 1.5],
        [1080, 1.1],
        [120, 1.2],
      ]),
      pines(530, 100, 70, 22, 'G4'),
      sea(540),
    ),

  WUBRG: () => {
    const range = ridge(450, [
      ...([
        [120, 320],
        [280, 440],
        [450, 310],
        [560, 420],
      ] as [number, number][]),
      ...([
        [660, 330],
        [800, 440],
        [1040, 320],
      ] as [number, number][]),
    ]);
    return scene(
      'W',
      rainbow(),
      fill(range.d, 'R3'),
      fill(range.snow, 'snow'),
      swamp(hill(480, 40, -40, 340), 'B4', [
        [330, 1.2],
        [860, 1.3],
        [1070, 1.1],
        [120, 1.2],
      ]),
      pines(525, 84, 62, 18, 'G4'),
      wheatField(545, 26, -140, 380, 46),
      shore(572),
    );
  },
};

const drawn = new Map<string, Landscape>();

/** Paisaje de una combinación; se dibuja una sola vez. */
export function landscapeFor(key: string): Landscape {
  const saved = drawn.get(key);
  if (saved) return saved;
  const landscape = (SCENES[key] ?? SCENES.C)();
  drawn.set(key, landscape);
  return landscape;
}
