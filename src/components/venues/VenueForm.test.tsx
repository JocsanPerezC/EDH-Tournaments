import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VenueForm } from '@/components/venues/VenueForm';
import { newVenueDraft } from '@/domain/venues';
import i18n from '@/i18n';

const initial = {
  ...newVenueDraft(),
  id: 'venue-id',
  name: 'Mesa',
  province: 'Alajuela',
  canton: 'San Carlos',
  latitude: 10.32,
  longitude: -84.43,
};

describe('Formulario de sede', () => {
  it('normaliza los contactos, quita el punto y no reenvía el id del registro', () => {
    const save = vi.fn();
    render(<VenueForm initial={initial} onSave={save} onCancel={vi.fn()} busy={false} />);
    fireEvent.change(screen.getByLabelText(i18n.t('app.venues.form.website')), {
      target: { value: 'ejemplo.com' },
    });
    fireEvent.change(screen.getByLabelText(i18n.t('app.venues.form.phone')), {
      target: { value: ' +506 2000 0000 ' },
    });
    fireEvent.click(screen.getByText(i18n.t('app.venues.clear')));
    fireEvent.click(screen.getByText(i18n.t('app.venues.form.save')));
    expect(save).toHaveBeenCalledWith({
      ...newVenueDraft(),
      name: 'Mesa',
      province: initial.province,
      canton: initial.canton,
      website: 'https://ejemplo.com/',
      phone: '+506 2000 0000',
    });
  });
  it('avisa junto a cada campo inválido y no envía el formulario', () => {
    const save = vi.fn();
    render(
      <VenueForm
        initial={{ ...initial, name: ' ', phone: 'a', website: 'javascript:alert(1)' }}
        onSave={save}
        onCancel={vi.fn()}
        busy={false}
      />,
    );
    fireEvent.click(screen.getByText(i18n.t('app.venues.form.save')));
    expect(screen.getByText(i18n.t('app.venues.form.websiteError'))).toBeVisible();
    expect(screen.getByText(i18n.t('app.venues.form.phoneError'))).toBeVisible();
    expect(screen.getByText(i18n.t('app.messages.required'))).toBeVisible();
    expect(save).not.toHaveBeenCalled();
  });
  it('solo solicita GPS a petición y espera el resultado antes de guardar', () => {
    const getCurrentPosition = vi.fn();
    const save = vi.fn();
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
    try {
      render(<VenueForm initial={initial} onSave={save} onCancel={vi.fn()} busy={false} />);
      expect(getCurrentPosition).not.toHaveBeenCalled();
      fireEvent.click(screen.getByText(i18n.t('app.eventFields.useHere')));
      expect(getCurrentPosition).toHaveBeenCalledOnce();
      const button = screen.getByRole('button', { name: i18n.t('app.venues.form.save') });
      expect(button).toBeDisabled();
      fireEvent.submit(button.closest('form')!);
      expect(save).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
