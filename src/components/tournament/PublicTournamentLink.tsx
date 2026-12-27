import { Link, useLocation, type LinkProps } from 'react-router-dom';

/** Enlace a la página de un torneo: recuerda dónde se abrió para que «Volver» regrese ahí. */
export function PublicTournamentLink(props: LinkProps) {
  const { pathname, search } = useLocation();
  return <Link {...props} state={{ from: pathname + search }} />;
}
