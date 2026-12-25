import type { InputHTMLAttributes, ReactNode } from 'react';
import type { EventDraft } from '@/domain/events';
import type { EventDraftErrors, EventInputName } from '@/features/events/eventDraftErrors';

/** Lo que cada parte del formulario del evento necesita para mostrar y cambiar sus campos. */
export type EventFormTools = {
  draft: EventDraft;
  busy: boolean;
  patch: (change: Partial<EventDraft>) => void;
  input: (
    key: EventInputName,
    label: string,
    options?: InputHTMLAttributes<HTMLInputElement>,
  ) => ReactNode;
  error: (key: keyof EventDraftErrors) => ReactNode;
  described: (key: keyof EventDraftErrors) => {
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  };
};
