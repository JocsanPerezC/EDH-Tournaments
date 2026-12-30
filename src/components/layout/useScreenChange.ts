import { createContext, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { enterScreen } from '@/lib/appearance/screenMotion';

/** La ruta que se tocó y todavía se está descargando: el menú ya la marca. */
export const PendingScreen = createContext<string | undefined>(undefined);

/**
 * El cambio de una pantalla a otra. El enrutador deja quieta la anterior mientras descarga la
 * siguiente: `pending` dice cuál se tocó, para marcarla en el menú y avisar si tarda. Al llegar,
 * sus tarjetas se reparten en `main`, salvo con `quiet`.
 */
export function useScreenChange(quiet: boolean) {
  const { pathname, key } = useLocation();
  const type = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const before = useRef('');
  const [pending, setPending] = useState<{ path: string; from: string }>();

  useLayoutEffect(() => {
    if (!quiet) return enterScreen(main.current!, pathname, type === 'POP');
  }, [pathname, quiet, type]);

  return {
    main,
    pending: pending?.from === key ? pending.path : undefined,
    /** Van en la raíz del marco: si un toque cambió la dirección, hay una pantalla en camino. */
    watch: {
      onClickCapture: () => {
        before.current = window.location.pathname;
      },
      onClick: () => {
        const path = window.location.pathname;
        if (path === before.current) return;
        setPending(path === pathname ? undefined : { path, from: key });
      },
    },
  };
}
