import { useTranslation } from 'react-i18next';
import { VisibilityChoice } from '@/components/ui/VisibilityChoice';

/** Si el torneo sale en Explorar. Privado conserva el enlace, el QR y el código. */
export function TournamentVisibilityField({
  listed,
  disabled,
  onChange,
}: {
  listed: boolean;
  disabled?: boolean;
  onChange: (listed: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <VisibilityChoice
      legend={t('app.eventFields.visibility')}
      options={(['private', 'public'] as const).map((value) => ({
        value,
        label: t(`app.eventFields.${value}`),
      }))}
      value={listed ? 'public' : 'private'}
      hint={t(listed ? 'app.createTournament.publicHint' : 'app.createTournament.privateHint')}
      disabled={disabled}
      onChange={(value) => onChange(value === 'public')}
    />
  );
}
