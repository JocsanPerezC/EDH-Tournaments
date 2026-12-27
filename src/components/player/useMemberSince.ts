import { useTranslation } from 'react-i18next';

/** «Se unió en agosto de 2026». */
export function useMemberSince() {
  const { t, i18n } = useTranslation();
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' });
  return (date: string) => t('app.friends.player.joined', { date: month.format(new Date(date)) });
}
