import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendFeedback } from '@/data/feedbackRepository';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import '@/i18n';
import { FeedbackDialog } from '@/features/landing/components/FeedbackDialog';

vi.mock('@/data/feedbackRepository', () => ({
  FEEDBACK_KINDS: ['idea', 'problem', 'question'],
  sendFeedback: vi.fn(),
}));

const open = (signedIn = false) =>
  render(
    <ShowcaseAuthProvider signedIn={signedIn}>
      <FeedbackDialog onClose={vi.fn()} />
    </ShowcaseAuthProvider>,
  );
const fill = (message: string, name = 'Ana', email = '') => {
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: message } });
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Your email (optional)'), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('FeedbackDialog', () => {
  it('explica cada campo inválido y no envía', () => {
    open();
    fill('Hey', '', 'ana');
    expect(screen.getByLabelText('Your name').getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByText(/at least 5 letters/)).not.toBeNull();
    expect(screen.getByLabelText('Your email (optional)').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(sendFeedback).not.toHaveBeenCalled();
  });

  it('envía el mensaje y agradece', async () => {
    vi.mocked(sendFeedback).mockResolvedValue();
    open();
    fireEvent.click(screen.getByLabelText('A problem'));
    fill('It does not load');
    await screen.findByText('Thanks for writing!');
    expect(sendFeedback).toHaveBeenCalledWith('problem', 'It does not load', 'Ana', '');
  });

  it('con sesión no pide el nombre ni el correo', async () => {
    vi.mocked(sendFeedback).mockResolvedValue();
    open(true);
    expect(screen.queryByLabelText('Your name')).toBeNull();
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Great app' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Thanks for writing!');
  });

  it('si falla, lo dice y conserva lo escrito', async () => {
    vi.mocked(sendFeedback).mockRejectedValue(new Error('offline'));
    open();
    fill('It does not load');
    await screen.findByRole('alert');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Message').value).toBe('It does not load');
  });
});
