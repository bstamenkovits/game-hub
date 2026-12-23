import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getThemeSnapshot,
  setTheme,
  subscribeTheme,
  THEME_KEY,
} from './themeStore';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('themeStore', () => {
  it('returns dark when no theme is saved', () => {
    expect(getThemeSnapshot()).toBe('dark');
  });

  it('returns dark when the saved theme is invalid', () => {
    window.localStorage.setItem(THEME_KEY, 'blue');

    expect(getThemeSnapshot()).toBe('dark');
  });

  it('saves the theme and returns it', () => {
    setTheme('light');

    expect(window.localStorage.getItem(THEME_KEY)).toBe('light');
    expect(getThemeSnapshot()).toBe('light');
  });

  it('notifies subscribers until they unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);

    setTheme('light');
    unsubscribe();
    setTheme('dark');

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('notifies subscribers when another tab changes the theme', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);

    window.dispatchEvent(new StorageEvent('storage', { key: THEME_KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    unsubscribe();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('returns dark and does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => {
      setTheme('light');
    }).not.toThrow();
    expect(getThemeSnapshot()).toBe('dark');
  });
});
