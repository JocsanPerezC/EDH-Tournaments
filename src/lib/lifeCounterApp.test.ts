import { describe, expect, it } from 'vitest';
import { devicePlatform } from '@/lib/lifeCounterApp';

describe('devicePlatform', () => {
  const platform = (userAgent: string, maxTouchPoints = 0) =>
    devicePlatform({ userAgent, maxTouchPoints });

  it('reconoce Android, iPhone y iPad, que se presenta como Mac', () => {
    expect(platform('Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/140 Mobile', 5)).toBe(
      'android',
    );
    expect(platform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe('ios');
    expect(platform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5)).toBe('ios');
    expect(platform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari')).toBe('other');
    expect(platform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10)).toBe('other');
  });
});
