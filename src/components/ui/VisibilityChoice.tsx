import type { ComponentProps } from 'react';
import { Globe, Link2, LockKeyhole } from 'lucide-react';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';

const icons = { private: LockKeyhole, unlisted: Link2, public: Globe };

/** Quién ve algo, con las opciones a la vista y una línea que explica la elegida. */
export function VisibilityChoice<T extends keyof typeof icons>({
  options,
  ...props
}: Omit<ComponentProps<typeof SegmentedChoice<T>>, 'options'> & {
  options: { value: T; label: string }[];
}) {
  return (
    <SegmentedChoice
      {...props}
      options={options.map((option) => ({ ...option, icon: icons[option.value] }))}
    />
  );
}
