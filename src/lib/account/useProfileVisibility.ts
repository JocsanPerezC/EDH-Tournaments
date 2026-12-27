import { useEffect, useState } from 'react';
import { loadProfileVisibility } from '@/data/publicProfileRepository';
import type { ProfileVisibility } from '@/domain/publicProfile';

/** Quién ve el perfil propio; sin definir mientras carga o si no se pudo saber. */
export function useProfileVisibility(profileId?: string) {
  const [visibility, setVisibility] = useState<ProfileVisibility>();
  useEffect(() => {
    if (!profileId) return;
    let active = true;
    void loadProfileVisibility(profileId)
      .then((value) => {
        if (active) setVisibility(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [profileId]);
  return [visibility, setVisibility] as const;
}
