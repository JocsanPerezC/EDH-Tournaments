import { describe, expect, it } from 'vitest';
import { landscapeFor } from '@/components/landscape/landscapes';
import { LANDSCAPES, toggleLandColor } from '@/lib/appearance/background';
import { common as en } from '@/i18n/en/common';
import { common as es } from '@/i18n/es/common';

describe('paisajes de fondo', () => {
  it('hay uno propio, bien dibujado y con nombre, para cada combinación de colores', () => {
    expect(LANDSCAPES).toHaveLength(32);
    const drawings = LANDSCAPES.map((key) => JSON.stringify(landscapeFor(key)));
    expect(new Set(drawings).size).toBe(32);
    drawings.forEach((drawing) => expect(drawing).not.toMatch(/NaN|undefined|null/));
    [es, en].forEach(({ settings }) =>
      expect(Object.keys(settings.background.names).sort()).toEqual([...LANDSCAPES].sort()),
    );
  });

  it('usa solo los colores de su combinación en el suelo', () => {
    const grounds = (key: string) =>
      landscapeFor(key)
        .layers.map(({ ink }) => ink)
        .filter((ink) => /^[WUBRGC][2-4]$/.test(ink))
        .map((ink) => ink[0]);
    LANDSCAPES.forEach((key) =>
      expect([...new Set(grounds(key))].sort().join(''), key).toBe([...key].sort().join('')),
    );
  });

  it('suma y quita colores en el orden de siempre', () => {
    expect(toggleLandColor('G', 'B')).toBe('BG');
    expect(toggleLandColor('WUBRG', 'U')).toBe('WBRG');
    expect(toggleLandColor('G', 'G')).toBe('C');
    expect(toggleLandColor('C', 'R')).toBe('R');
  });
});
