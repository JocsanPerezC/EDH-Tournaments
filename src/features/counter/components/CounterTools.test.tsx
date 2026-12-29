import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CounterTools } from '@/features/counter/components/CounterTools';
import i18n from '@/i18n';
import { LIFE_COUNTER_APK_URL } from '@/lib/lifeCounterApp';

const noop = () => undefined;

function openTools(userAgent: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  render(
    <MemoryRouter>
      <CounterTools
        players={4}
        startingLife={40}
        rolling={false}
        fullscreen={{ supported: false, active: false, toggle: async () => undefined }}
        onRoll={noop}
        onFlip={noop}
        onChooseFirst={noop}
        onRestart={noop}
        onClose={noop}
      />
    </MemoryRouter>,
  );
}

const appButton = () => screen.queryByRole('button', { name: i18n.t('app.counter.app.open') });

describe('App para Android en Herramientas', () => {
  afterEach(() => vi.restoreAllMocks());

  it('en Android se descarga directo, sin QR', () => {
    openTools('Mozilla/5.0 (Linux; Android 15; Pixel 8)');
    fireEvent.click(appButton()!);
    expect(
      screen.getByRole('link', { name: i18n.t('app.counter.app.download') }).getAttribute('href'),
    ).toBe(LIFE_COUNTER_APK_URL);
    expect(screen.queryByText(i18n.t('app.counter.app.scan'))).toBeNull();
  });

  it('en una computadora ofrece el QR y también el archivo', async () => {
    openTools('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
    fireEvent.click(appButton()!);
    expect(await screen.findByAltText(i18n.t('app.counter.app.qrAlt'))).toBeTruthy();
    expect(screen.getByRole('link', { name: i18n.t('app.counter.app.downloadFile') })).toBeTruthy();
  });

  it('en iPhone no aparece', () => {
    openTools('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)');
    expect(appButton()).toBeNull();
  });
});
