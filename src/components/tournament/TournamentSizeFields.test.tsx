import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  TournamentSizeFields,
  type TournamentSize,
} from '@/components/tournament/TournamentSizeFields';
import i18n from '@/i18n';

const label = (key: string) => i18n.t(`app.createTournament.${key}`);

function setup(initial: TournamentSize, advisory = false) {
  let latest = initial;
  function Harness() {
    const [size, setSize] = useState(initial);
    latest = size;
    return <TournamentSizeFields value={size} onChange={setSize} advisory={advisory} />;
  }
  render(<Harness />);
  return () => latest;
}
const players = () => screen.getByLabelText(label('maxPlayersShort'));

describe('TournamentSizeFields', () => {
  it('calcula las mesas al cambiar los jugadores, hasta que se elige otra cantidad', () => {
    const size = setup({ rounds: '3', maxPlayers: '32', maxTables: '8' });
    expect(screen.queryByLabelText(label('maxTablesShort'))).toBeNull();
    fireEvent.change(players(), { target: { value: '12' } });
    expect(size().maxTables).toBe('3');

    fireEvent.click(screen.getByRole('button', { name: label('changeTables') }));
    fireEvent.change(screen.getByLabelText(label('maxTablesShort')), { target: { value: '4' } });
    fireEvent.change(players(), { target: { value: '16' } });
    expect(size().maxTables).toBe('4');
    fireEvent.change(players(), { target: { value: '40' } });
    expect(players()).toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(screen.getByRole('button', { name: label('automaticTables') }));
    expect(size().maxTables).toBe('10');
    expect(players()).toHaveAttribute('aria-invalid', 'false');
  });

  it('en un torneo ya creado, un reparto que no cuadra solo se avisa', () => {
    setup({ rounds: '3', maxPlayers: '8', maxTables: '8' }, true);
    expect(screen.getByLabelText(label('maxTablesShort'))).toHaveValue('8');
    expect(players()).toHaveAttribute('aria-invalid', 'false');
  });
});
