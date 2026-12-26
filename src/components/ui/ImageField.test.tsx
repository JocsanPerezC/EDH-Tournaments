import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventForm } from '@/features/events/components/EventForm';
import { showcaseEvents, showcaseVenues } from '@/features/showcase/fixtures/events';
import i18n from '@/i18n';
import { resizeImage } from '@/lib/resizeImage';

vi.mock('@/lib/resizeImage', () => ({ resizeImage: vi.fn() }));
const reduced = new Blob(['chica'], { type: 'image/jpeg' });
const file = (type: string) => new File(['foto'], 'cartel', { type });

function setup(imageUrl?: string) {
  const onSave = vi.fn(() => Promise.resolve());
  render(
    <EventForm
      initial={{ ...showcaseEvents[0], imageUrl }}
      venues={showcaseVenues}
      busy={false}
      onSave={onSave}
      onCancel={vi.fn()}
    />,
  );
  const save = () => fireEvent.submit(document.querySelector('form')!);
  return { onSave, save };
}

describe('Imagen del evento', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  beforeEach(() => {
    vi.mocked(resizeImage).mockReset().mockResolvedValue(reduced);
    URL.createObjectURL = vi.fn(() => 'blob:nueva');
    URL.revokeObjectURL = vi.fn();
  });

  it('conserva la imagen guardada si no se toca', () => {
    const { onSave, save } = setup('/guardada.jpg');
    expect(screen.getByRole('img')).toHaveAttribute('src', '/guardada.jpg');
    save();
    expect(onSave).toHaveBeenCalledWith(expect.anything(), undefined);
  });

  it('entrega la imagen reducida', async () => {
    const { onSave, save } = setup();
    fireEvent.change(screen.getByLabelText('Elegir imagen'), {
      target: { files: [file('image/png')] },
    });
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:nueva'));
    save();
    expect(onSave).toHaveBeenCalledWith(expect.anything(), reduced);
  });

  it('quita la imagen guardada', () => {
    const { onSave, save } = setup('/guardada.jpg');
    fireEvent.click(screen.getByRole('button', { name: 'Quitar imagen' }));
    expect(screen.queryByRole('img')).toBeNull();
    save();
    expect(onSave).toHaveBeenCalledWith(expect.anything(), null);
  });

  it('explica por qué no acepta un archivo', async () => {
    setup();
    fireEvent.change(screen.getByLabelText('Elegir imagen'), {
      target: { files: [file('application/pdf')] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos usar ese archivo');
    expect(resizeImage).not.toHaveBeenCalled();
  });
});
