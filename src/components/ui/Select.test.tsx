import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Select } from '@/components/ui/Select';

const options = [
  { value: 'a', label: 'Commander' },
  { value: 'b', label: 'cEDH' },
  { value: 'c', label: 'Oathbreaker' },
];
const onSubmit = vi.fn();

function Form({ initial = 'a' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget).get('format'));
      }}
    >
      <Select
        name="format"
        label="Formato"
        placeholder="Elige uno"
        options={options}
        value={value}
        onChange={setValue}
      />
      <button>Guardar</button>
    </form>
  );
}
const field = () => screen.getByRole('button', { name: /^Formato/ });

describe('Select', () => {
  it('se elige con el teclado y el valor viaja en el formulario', () => {
    render(<Form />);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    const list = screen.getByRole('listbox', { name: 'Formato' });
    expect(list).toHaveFocus();
    fireEvent.keyDown(list, { key: 'o' }); // La primera letra salta a la opción.
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field()).toHaveFocus();
    expect(field()).toHaveTextContent('Oathbreaker');
    fireEvent.click(screen.getByText('Guardar'));
    expect(onSubmit).toHaveBeenLastCalledWith('c');
  });

  it('Escape cierra la lista sin cambiar nada ni cerrar el diálogo que la contiene', () => {
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    render(<Form />);
    fireEvent.click(field());
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    document.removeEventListener('keydown', outside);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field()).toHaveTextContent('Commander');
    expect(outside).not.toHaveBeenCalled();
  });

  it('sin una opción válida muestra el texto de ayuda', () => {
    render(<Form initial="" />);
    expect(field()).toHaveTextContent('Elige uno');
  });
});
