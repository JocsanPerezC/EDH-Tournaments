import type { CSSProperties } from 'react';
import { landscapeFor } from '@/components/landscape/landscapes';

/** El paisaje de una combinación de colores: decorativo, con sus tonos en `landscapes.css`. */
export function LandscapeArt({
  landscape,
  className,
  viewBox = '0 100 1200 500',
}: {
  landscape: string;
  className: string;
  viewBox?: string;
}) {
  const { sky, layers } = landscapeFor(landscape);
  return (
    <div
      aria-hidden
      className={`landscape ${className}`}
      style={{ '--land-sky': `var(--land-${sky}0)` } as CSSProperties}
    >
      <svg viewBox={viewBox} preserveAspectRatio="xMidYMax slice">
        {layers.map(({ d, ink, stroke }, index) => (
          <path
            key={index}
            d={d}
            className={stroke ? 'landscape__line' : undefined}
            style={{ color: `var(--land-${ink})` }}
          />
        ))}
      </svg>
    </div>
  );
}
