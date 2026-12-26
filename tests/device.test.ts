import { describe, expect, it } from 'vitest';
import { isMobileDevice } from '../src/utils/device';

const desktop = {
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36',
  platform: 'Win32',
  maxTouchPoints: 0,
};

describe('dukungan desktop', () => {
  it.each([
    'Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/131.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 13; SM-X700) Chrome/131.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Windows Phone 10.0; Android 6.0.1) Mobile',
  ])('menolak user agent HP atau tablet: %s', (userAgent) => {
    expect(isMobileDevice({ ...desktop, userAgent })).toBe(true);
  });

  it('mendeteksi iPad yang memakai identitas Mac untuk situs desktop', () => {
    expect(
      isMobileDevice({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      })
    ).toBe(true);
  });

  it('mengikuti informasi mobile dari browser bila tersedia', () => {
    expect(
      isMobileDevice({ ...desktop, userAgentData: { mobile: true } })
    ).toBe(true);
  });

  it('tetap mengenali HP ketika userAgentData.mobile bernilai false', () => {
    expect(
      isMobileDevice({
        ...desktop,
        userAgent: 'Android',
        userAgentData: { mobile: false },
      })
    ).toBe(true);
  });

  it('mengizinkan desktop, laptop layar sentuh, Mac, dan Linux', () => {
    expect(isMobileDevice(desktop)).toBe(false);
    expect(isMobileDevice({ ...desktop, maxTouchPoints: 10 })).toBe(false);
    expect(
      isMobileDevice({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      })
    ).toBe(false);
    expect(
      isMobileDevice({
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0',
        platform: 'Linux x86_64',
        maxTouchPoints: 0,
      })
    ).toBe(false);
  });
});
