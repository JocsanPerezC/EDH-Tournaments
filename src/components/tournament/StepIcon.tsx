import { ClipboardList, Flag, Play, Shuffle, UserPlus } from 'lucide-react';
import type { NextStep } from '@/domain/nextStep';

const icons = {
  players: UserPlus,
  generate: Shuffle,
  start: Play,
  results: ClipboardList,
  close: Flag,
};

/** Icono del botón del siguiente paso; el texto lo da `stepAction`. */
export function StepIcon({ step }: { step: NextStep }) {
  const Icon = icons[step.kind];
  return <Icon size={16} aria-hidden="true" />;
}
