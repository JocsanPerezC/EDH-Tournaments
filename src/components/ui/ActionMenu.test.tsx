import { fireEvent, render, screen } from '@testing-library/react';
import { Pencil, Trash2 } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { ActionMenu } from '@/components/ui/ActionMenu';

function open() {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const { container } = render(
    <MemoryRouter>
      <ActionMenu
        label="Opciones de Ana"
        actions={[
          { label: 'Editar', icon: Pencil, onSelect: onEdit },
          { label: 'Bloqueada', icon: Pencil, disabled: true, onSelect: onEdit },
          { label: 'Eliminar', icon: Trash2, danger: true, onSelect: onDelete },
        ]}
      />
    </MemoryRouter>,
  );
  const trigger = screen.getByRole('button', { name: 'Opciones de Ana' });
  fireEvent.click(trigger);
  return { container, trigger, onEdit, onDelete };
}

it('se abre fuera de su contenedor, se recorre con flechas y ejecuta la acción', () => {
  const { container, trigger, onEdit, onDelete } = open();
  expect(container).not.toContainElement(screen.getByRole('group'));
  const edit = screen.getByRole('button', { name: 'Editar' });
  const remove = screen.getByRole('button', { name: 'Eliminar' });
  expect(edit).toHaveFocus();
  fireEvent.keyDown(edit, { key: 'ArrowDown' });
  expect(remove).toHaveFocus();
  fireEvent.click(remove);
  expect(onDelete).toHaveBeenCalledOnce();
  expect(onEdit).not.toHaveBeenCalled();
  expect(screen.queryByRole('group')).toBeNull();
  expect(trigger).toHaveFocus();
});

it.each(['Escape', 'Tab'])('%s lo cierra y devuelve el foco al botón', (key) => {
  const { trigger } = open();
  fireEvent.keyDown(document.activeElement!, { key });
  expect(screen.queryByRole('group')).toBeNull();
  expect(trigger).toHaveFocus();
});
