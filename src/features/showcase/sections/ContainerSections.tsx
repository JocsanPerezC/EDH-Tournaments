import { useTranslation } from 'react-i18next';
import { Layers3 } from 'lucide-react';
import { Accordion, AccordionItem } from '@/components/ui/accordion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { Avatar } from '@/components/ui/Avatar';
import { AvatarStack } from '@/components/tournament/BattleGlyphs';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { showcasePlayers } from '@/features/showcase/fixtures/tournaments';

export function ContainersSection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="containers"
      titleKey="app.showcase.containers"
      sources={[
        'Card · src/components/ui/card.tsx',
        '.app-panel · src/styles/app-tools.css',
        'Accordion · src/components/ui/accordion.tsx',
      ]}
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Variant label="Card">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>{t('app.showcase.cardTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-6 text-muted-foreground">
              {t('app.showcase.cardDescription')}
            </CardContent>
          </Card>
        </Variant>
        <Variant label={t('app.showcase.cardAsPanel')} duplicate>
          <Card className="border-[1.5px] border-[#DED6C5] bg-[#FFFDF7] shadow-[4px_5px_0_rgba(17,17,17,.07)]">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2 text-accent">
                <Layers3 size={18} aria-hidden="true" />
                <CardTitle>{t('app.showcase.cardTitle')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="text-sm leading-6 text-muted-foreground">
              {t('app.showcase.cardDescription')}
            </CardContent>
          </Card>
        </Variant>
        <Variant label=".app-panel">
          <div className="app-panel">
            <strong>{t('app.showcase.cardTitle')}</strong>
            <p className="mb-0 mt-2 text-sm text-muted-foreground">
              {t('app.showcase.cardDescription')}
            </p>
          </div>
        </Variant>
        <Variant label=".app-panel--sheet">
          <div className="app-panel app-panel--sheet">
            <strong>{t('app.showcase.cardTitle')}</strong>
          </div>
          <p className="showcase-note">
            {t('app.showcase.missingClass', { name: 'app-panel--sheet' })}
          </p>
        </Variant>
      </div>
      <Variant label="Accordion">
        <Accordion>
          <AccordionItem title={t('app.showcase.accordionFirst')}>
            {t('app.showcase.accordionFirstDescription')}
          </AccordionItem>
          <AccordionItem title={t('app.showcase.accordionSecond')}>
            {t('app.showcase.accordionSecondDescription')}
          </AccordionItem>
        </Accordion>
        <p className="showcase-note">{t('app.showcase.missingClass', { name: 'ds-accordion' })}</p>
      </Variant>
    </ShowcaseSection>
  );
}

export function IdentitySection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="identity"
      titleKey="app.showcase.identity"
      sources={[
        'Avatar · src/components/ui/Avatar.tsx',
        'AvatarStack · src/features/tournaments/components/BattleGlyphs.tsx',
        'LanguageSelector · src/components/ui/LanguageSelector.tsx',
      ]}
    >
      <Variant label="Avatar">
        <div className="flex flex-wrap items-end gap-5">
          <figure className="showcase-inline">
            <Avatar name="Ana" src="/default-avatar.svg" className="standings-table__avatar" />
            <figcaption>{t('app.showcase.withImage')}</figcaption>
          </figure>
          <figure className="showcase-inline">
            <Avatar name="Bruno" className="standings-table__avatar" />
            <figcaption>{t('app.showcase.initials')}</figcaption>
          </figure>
          <figure className="showcase-inline">
            <Avatar name="Carla" src="/no-existe.png" className="standings-table__avatar" />
            <figcaption>{t('app.showcase.brokenImage')}</figcaption>
          </figure>
          <figure className="showcase-inline">
            <Avatar name="Diego" className="player-slip__avatar" />
            <figcaption>player-slip__avatar</figcaption>
          </figure>
          <figure className="showcase-inline">
            <Avatar name="Elena" className="app-sidebar__profile-avatar" />
            <figcaption>app-sidebar__profile-avatar</figcaption>
          </figure>
        </div>
        <p className="showcase-note">{t('app.showcase.avatarSizes')}</p>
      </Variant>
      <Variant label="AvatarStack" source="BattleGlyphs.tsx">
        <div className="flex flex-wrap gap-6">
          <AvatarStack players={showcasePlayers.slice(0, 2)} />
          <AvatarStack players={showcasePlayers} />
        </div>
      </Variant>
      <Variant label="LanguageSelector">
        <div className="flex flex-wrap items-center gap-4 pb-28">
          <LanguageSelector />
          <LanguageSelector compact />
          <LanguageSelector align="start" />
          <LanguageSelector align="end" compact />
          <LanguageSelector direction="up" />
        </div>
        <p className="showcase-note">{t('app.showcase.languageVariants')}</p>
      </Variant>
    </ShowcaseSection>
  );
}
