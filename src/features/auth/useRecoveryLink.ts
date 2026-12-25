import { useEffect, useState } from 'react';

const recoveryRequestKey = 'torneos-tcg.password-recovery.request';
const recoveryOpenedKey = 'torneos-tcg.password-recovery.opened';

/**
 * Avisa a la pestaña que pidió recuperar la contraseña cuando el enlace del correo se abre en
 * otra (las dos se comunican por localStorage).
 */
export function useRecoveryLink({
  recovery,
  reset,
  signedIn,
}: {
  recovery: boolean;
  reset: boolean;
  signedIn: boolean;
}) {
  const [recoveryRequestId, setRecoveryRequestId] = useState('');
  const [recoveryOpened, setRecoveryOpened] = useState(false);

  useEffect(() => {
    if (!reset || !signedIn) return;
    const requestId = localStorage.getItem(recoveryRequestKey);
    if (requestId) localStorage.setItem(recoveryOpenedKey, requestId);
  }, [reset, signedIn]);

  useEffect(() => {
    if (!recovery || !recoveryRequestId) return;
    const markOpened = (requestId: string | null) => {
      if (requestId === recoveryRequestId) setRecoveryOpened(true);
    };
    markOpened(localStorage.getItem(recoveryOpenedKey));
    const onStorage = (event: StorageEvent) => {
      if (event.key === recoveryOpenedKey) markOpened(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [recovery, recoveryRequestId]);

  const markRequested = () => {
    const requestId = `${Date.now()}-${Math.random()}`;
    localStorage.setItem(recoveryRequestKey, requestId);
    localStorage.removeItem(recoveryOpenedKey);
    setRecoveryRequestId(requestId);
  };

  return { recoveryOpened, markRequested };
}
