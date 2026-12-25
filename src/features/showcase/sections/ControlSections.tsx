import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/Badge';
import { GoogleAuthButton } from '@/features/auth/components/GoogleAuthButton';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';

export function ButtonsSection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="buttons"
      titleKey="app.showcase.buttons"
      sources={[
        'Button · src/components/ui/button.tsx',
        '.app-button · src/styles/app-tools.css',
        'GoogleAuthButton · src/features/auth/components/GoogleAuthButton.tsx',
      ]}
    >
      <Variant label=".app-button">
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            className="app-button app-button--primary"
            onClick={() => showToast(t('app.showcase.toastMessage'))}
          >
            {t('app.showcase.primary')}
          </Button>
          <Button type="button" variant="outline" className="app-button app-button--secondary">
            {t('app.showcase.secondary')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--danger"
            onClick={() => showToast(t('app.showcase.dangerMessage'), true)}
          >
            {t('app.showcase.danger')}
          </Button>
          <Button type="button" disabled className="app-button">
            {t('app.showcase.disabled')}
          </Button>
          <Button type="button" className="app-button app-button--primary">
            <Plus size={16} aria-hidden="true" />
            {t('app.showcase.withIcon')}
          </Button>
          <Button type="button" variant="outline" className="app-button app-button--danger">
            <Trash2 size={16} aria-hidden="true" />
            {t('app.showcase.withIcon')}
          </Button>
        </div>
        <p className="showcase-note">{t('app.showcase.noGhostAppButton')}</p>
      </Variant>
      <Variant label="Button · variant">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button">default</Button>
          <Button type="button" variant="outline">
            outline
          </Button>
          <Button type="button" variant="ghost">
            ghost
          </Button>
          <Button type="button" disabled>
            {t('app.showcase.disabled')}
          </Button>
        </div>
      </Variant>
      <Variant label="Button · size">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm">
            sm
          </Button>
          <Button type="button">default</Button>
          <Button type="button" size="lg">
            lg
          </Button>
        </div>
        <Button type="button" className="app-button app-button--primary mt-3 w-full">
          w-full
        </Button>
      </Variant>
      <Variant label="GoogleAuthButton">
        <div className="max-w-sm">
          <GoogleAuthButton
            requiresConsent
            onConsentRequired={() => showToast(t('app.showcase.googleConsent'))}
          />
        </div>
      </Variant>
    </ShowcaseSection>
  );
}

export function FieldsSection() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    showToast(t('app.showcase.formSaved'));
  };
  return (
    <ShowcaseSection
      id="fields"
      titleKey="app.showcase.fields"
      sources={['.app-field · src/styles/app-tools.css', 'FormLimits · src/app/FormLimits.tsx']}
    >
      <form className="grid gap-4 md:grid-cols-2" onSubmit={submitForm}>
        <label className="text-sm font-semibold">
          {t('app.common.name')}
          <input
            className="app-field"
            name="name"
            placeholder={t('app.showcase.namePlaceholder')}
          />
        </label>
        <label className="text-sm font-semibold">
          {t('app.showcase.format')}
          <select className="app-field" name="format" defaultValue="">
            <option value="" disabled>
              {t('app.showcase.selectOption')}
            </option>
            <option>{t('app.showcase.commander')}</option>
          </select>
        </label>
        <label className="text-sm font-semibold">
          {t('app.showcase.textarea')}
          <textarea
            className="app-field"
            name="names"
            rows={3}
            placeholder={t('app.showcase.textareaPlaceholder')}
          />
        </label>
        <label className="text-sm font-semibold">
          {t('app.showcase.number')}
          <input className="app-field" name="rounds" type="number" defaultValue={3} />
        </label>
        <label className="text-sm font-semibold">
          {t('app.showcase.withError')}
          <input
            className="app-field"
            name="displayName"
            required
            aria-invalid="true"
            defaultValue=""
          />
          <span className="showcase-note">{t('app.showcase.noErrorStyle')}</span>
        </label>
        <label className="text-sm font-semibold">
          {t('app.showcase.disabled')}
          <input className="app-field" disabled defaultValue={t('app.showcase.namePlaceholder')} />
        </label>
        <label className="text-sm font-semibold md:col-span-2">
          {t('app.showcase.limits')}
          <input
            className="app-field"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <span className="showcase-note">
            {t('app.showcase.limitsHint', { count: name.length, max: 80 })}
          </span>
        </label>
        <Button className="app-button app-button--primary w-fit" type="submit">
          {t('app.common.save')}
        </Button>
      </form>
    </ShowcaseSection>
  );
}

export function BadgesSection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="badges"
      titleKey="app.showcase.statuses"
      sources={['Badge · src/components/ui/Badge.tsx', '.app-badge · src/styles/app-tools.css']}
    >
      <Variant label="Badge" source="src/components/ui/Badge.tsx">
        <div className="flex flex-wrap gap-3">
          {['borrador', 'activa', 'completada', 'activo', 'finalizado', 'desconocido'].map(
            (status) => (
              <Badge key={status}>{status}</Badge>
            ),
          )}
        </div>
      </Variant>
      <Variant
        label={t('app.showcase.inlineBadges')}
        source="src/features/showcase/ComponentShowcasePage.tsx (antes)"
        duplicate
      >
        <div className="flex flex-wrap gap-3">
          <span className="app-badge border border-[#E7E2D2] bg-[#F4F1E7] text-muted-foreground">
            {t('app.common.draft')}
          </span>
          <span className="app-badge border border-[#BDE8CC] bg-[#E5F7EC] text-[#168050]">
            {t('app.common.activeStatus')}
          </span>
          <span className="app-badge border border-[#D6DEFF] bg-[#E9EDFF] text-[#3D5AFB]">
            {t('app.common.completed')}
          </span>
          <span className="app-badge border border-[#DDD0FF] bg-[#F0E9FF] text-[#5B1FE0]">
            {t('app.common.finished')}
          </span>
        </div>
      </Variant>
    </ShowcaseSection>
  );
}
