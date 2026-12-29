import { useState } from 'react';
import { LayoutGrid, Mountain, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ColorPips } from '@/components/decks/ColorPips';
import { LandscapeArt } from '@/components/landscape/LandscapeArt';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';
import {
  isLandscape,
  LAND_COLORS,
  setBackgroundSetting,
  toggleLandColor,
  useBackground,
} from '@/lib/appearance/background';

type Kind = 'landscape' | 'classic' | 'plain';

/** Fondo de la app: el clásico, liso o el paisaje de los colores que se toquen. */
export function BackgroundField() {
  const { t } = useTranslation();
  const background = useBackground();
  const kind: Kind = isLandscape(background) ? 'landscape' : (background as Kind);
  // Al volver a «Paisaje» sigue el último que se vio.
  const [last, setLast] = useState(kind === 'landscape' ? background : 'G');
  const choose = (landscape: string) => {
    setLast(landscape);
    setBackgroundSetting(landscape);
  };
  return (
    <div className="background-field">
      <SegmentedChoice
        legend={t('app.settings.background.title')}
        value={kind}
        hint={t(`app.settings.background.${kind}Help`)}
        options={[
          { value: 'landscape', label: t('app.settings.background.landscape'), icon: Mountain },
          { value: 'classic', label: t('app.settings.background.classic'), icon: LayoutGrid },
          { value: 'plain', label: t('app.settings.background.plain'), icon: Square },
        ]}
        onChange={(next) => (next === 'landscape' ? choose(last) : setBackgroundSetting(next))}
      />
      {kind === 'landscape' && (
        <>
          <fieldset className="background-field__colors">
            <legend className="sr-only">{t('app.settings.background.colors')}</legend>
            {LAND_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-pressed={background.includes(color)}
                onClick={() => choose(toggleLandColor(background, color))}
              >
                <span aria-hidden>
                  <ColorPips colors={color} symbols />
                </span>
                {t(`app.decks.colors.${color}`)}
              </button>
            ))}
          </fieldset>
          <figure className="background-field__preview">
            <LandscapeArt
              landscape={background}
              className="background-field__art"
              viewBox="0 160 1200 440"
            />
            <figcaption aria-live="polite">
              {t(`app.settings.background.names.${background}`)}
            </figcaption>
          </figure>
        </>
      )}
    </div>
  );
}
