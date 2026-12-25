import { useTranslation } from 'react-i18next';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';

const tokens = [
  ['--background', '#fcfaec'],
  ['--foreground', '#111111'],
  ['--card', '#ffffff'],
  ['--primary', '#21b876'],
  ['--primary-foreground', '#ffffff'],
  ['--secondary / --muted', '#f2f0e5'],
  ['--muted-foreground', '#6b675c'],
  ['--accent / --blue', '#3d5afb'],
  ['--border', '#e7e2d2'],
  ['--violet', '#5b1fe0'],
  ['--red', '#c1272d'],
  ['--ink-soft', '#514d45'],
  ['--primary-strong', '#168050'],
  ['--primary-hover', '#1b9563'],
  ['--danger-text', '#a44840'],
  ['--border-strong', '#ded6c5'],
  ['--paper', '#fffdf7'],
  ['--highlight', '#fff6cb'],
  ['--accent-soft', '#e9edff'],
  ['--violet-soft', '#eee9ff'],
  ['--success-soft', '#e5f7ec'],
] as const;

// Escala de src/styles/base.css (ver docs/design-system.md).
const radii = ['--app-radius-sm', '--app-radius-md', '--app-radius-lg', '--app-radius-pill'];

const shadows = ['--app-shadow-sm', '--app-shadow-md', '--app-shadow-lg'];

export function FoundationsSection() {
  const { t } = useTranslation();
  const sample = t('app.showcase.typeSample');
  return (
    <ShowcaseSection
      id="foundations"
      titleKey="app.showcase.foundations"
      sources={['src/styles/base.css', 'docs/design-system.md']}
    >
      <Variant label={t('app.showcase.tokens')}>
        <ul className="showcase-swatches">
          {tokens.map(([name, hex]) => (
            <li key={name}>
              <span style={{ background: hex }} />
              <code>{name}</code>
              <small>{hex}</small>
            </li>
          ))}
        </ul>
      </Variant>
      <Variant label={t('app.showcase.typography')}>
        <div className="grid gap-3">
          <h1 className="m-0 text-5xl leading-none">h1 · {sample}</h1>
          <h2 className="m-0 text-3xl">h2 · {sample}</h2>
          <h3 className="m-0 text-xl">h3 · {sample}</h3>
          <h4 className="m-0 text-base">h4 · {sample}</h4>
          <p className="m-0">body · {sample}</p>
          <small className="text-xs text-muted-foreground">small · {sample}</small>
          <p className="showcase-eyebrow">eyebrow · {sample}</p>
          <code className="font-mono text-xs">mono · src/app/AppRouter.tsx</code>
        </div>
      </Variant>
      <div className="grid gap-5 md:grid-cols-2">
        <Variant label={t('app.showcase.radii')}>
          <ul className="showcase-shapes">
            {radii.map((radius) => (
              <li key={radius}>
                <span style={{ borderRadius: `var(${radius})` }} />
                <code>{radius}</code>
              </li>
            ))}
          </ul>
        </Variant>
        <Variant label={t('app.showcase.shadows')}>
          <ul className="showcase-shapes">
            {shadows.map((shadow) => (
              <li key={shadow}>
                <span style={{ boxShadow: `var(${shadow})` }} />
                <code>{shadow}</code>
              </li>
            ))}
          </ul>
        </Variant>
      </div>
    </ShowcaseSection>
  );
}
