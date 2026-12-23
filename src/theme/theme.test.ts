import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, getToggledTheme, isTheme, parseTheme } from './theme';

describe('isTheme', () => {
  it('accepts the theme names', () => {
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('light')).toBe(true);
  });

  it('rejects other values', () => {
    expect(isTheme('Light')).toBe(false);
    expect(isTheme('')).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(isTheme(1)).toBe(false);
  });
});

describe('parseTheme', () => {
  it('returns a valid theme unchanged', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
  });

  it('returns the default theme for a missing or invalid value', () => {
    expect(parseTheme(null)).toBe(DEFAULT_THEME);
    expect(parseTheme('blue')).toBe(DEFAULT_THEME);
  });

  it('uses dark as the default theme', () => {
    expect(DEFAULT_THEME).toBe('dark');
  });
});

describe('getToggledTheme', () => {
  it('returns the other theme', () => {
    expect(getToggledTheme('dark')).toBe('light');
    expect(getToggledTheme('light')).toBe('dark');
  });
});
