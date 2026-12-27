import { useId, useRef, useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { KnownPlayer } from '@/data/friendsRepository';
import { useFriendship } from '@/components/player/useFriendship';
import { Button } from '@/components/ui/button';
import { fieldErrorProps } from '@/components/ui/fieldA11y';
import { Modal } from '@/components/ui/modal';
import { FriendRow } from '@/features/friends/components/FriendRow';
import { nicknameError } from '@/lib/account/authValidation';
import { NICKNAME_MAX_LENGTH, normalizeNickname } from '@/lib/account/userProfile';

/** Agregar por apodo exacto o de entre quienes jugaron contigo. */
export function AddFriendModal({
  suggestions,
  onClose,
  onChange,
}: {
  suggestions: KnownPlayer[];
  onClose: () => void;
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const { busy, send } = useFriendship(onChange);
  const id = useId();

  const add = async (name: string) => {
    const result = await send(name);
    if (result === 'sent' || result === 'accepted') onClose();
    else if (result) setError(t(`app.friends.errors.${result}`, { name }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const invalid = nicknameError(nickname);
    if (invalid) {
      setError(t(invalid));
      input.current?.focus();
    } else void add(normalizeNickname(nickname)!);
  };

  return (
    <Modal title={t('app.friends.add')} description={t('app.friends.addHelp')} onClose={onClose}>
      <form noValidate className="friend-add" onSubmit={submit}>
        <label className="block text-sm font-medium" htmlFor={id}>
          {t('app.common.nickname')}
        </label>
        <div>
          <input
            ref={input}
            id={id}
            className="app-field"
            autoComplete="off"
            autoCapitalize="none"
            maxLength={NICKNAME_MAX_LENGTH}
            value={nickname}
            {...fieldErrorProps(`${id}-error`, error)}
            onChange={(event) => {
              setNickname(event.target.value);
              setError(undefined);
            }}
          />
          <Button type="submit" className="app-button app-button--primary" disabled={busy}>
            {t('app.friends.send')}
          </Button>
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="app-field-error">
            {error}
          </p>
        )}
      </form>
      {suggestions.length > 0 && (
        <section className="friends-section friend-known" aria-labelledby={`${id}-known`}>
          <h3 id={`${id}-known`}>{t('app.friends.known')}</h3>
          <ul>
            {suggestions.map((person) => (
              <li key={person.nickname} className="friend-row">
                <FriendRow
                  nickname={person.nickname}
                  avatarUrl={person.avatarUrl}
                  detail={person.tournament}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="app-button app-button--secondary"
                  disabled={busy}
                  aria-label={t('app.friends.addName', { name: person.nickname })}
                  onClick={() => void add(person.nickname)}
                >
                  <UserPlus aria-hidden="true" />
                  {t('app.friends.addShort')}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  );
}
