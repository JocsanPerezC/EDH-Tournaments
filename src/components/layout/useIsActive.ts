import { useContext } from 'react';
import { matchPath, useLocation } from 'react-router-dom';
import type { NavigationItem } from '@/components/layout/NavigationLink';
import { PendingScreen } from '@/components/layout/useScreenChange';

/** Si esa opción es la abierta, o la que se tocó y está en camino. */
export function useIsActive({ to, end, also }: NavigationItem) {
  const location = useLocation();
  const pending = useContext(PendingScreen);
  const path = pending ?? location.pathname;
  const hash = pending ? '' : location.hash;
  if (also?.some((prefix) => path.startsWith(prefix))) return true;
  if (to.includes('#')) return `${path}${hash}` === to;
  return matchPath({ path: to, end }, path) !== null && !(to === '/dashboard' && hash);
}
