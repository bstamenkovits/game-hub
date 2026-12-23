import { parseTheme, type Theme } from './theme';

/**
 * Theme store for `useSyncExternalStore`. `localStorage` holds the chosen theme.
 * Storage can be blocked or full, so no function throws.
 */

export const THEME_KEY = 'game-hub:theme';

const listeners = new Set<() => void>();

/** Reads the saved theme. Returns DEFAULT_THEME when there is no valid save or storage is blocked. */
export function getThemeSnapshot(): Theme {
  try {
    return parseTheme(window.localStorage.getItem(THEME_KEY));
  } catch {
    return parseTheme(null);
  }
}

/** Saves the theme and notifies the subscribers. Ignores storage errors. */
export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is full or blocked. The theme does not change.
  }
  for (const listener of listeners) {
    listener();
  }
}

/** Subscribes to theme changes in this tab and in other tabs. Returns the unsubscribe function. */
export function subscribeTheme(listener: () => void): () => void {
  function handleStorage(event: StorageEvent): void {
    if (event.key === THEME_KEY || event.key === null) {
      listener();
    }
  }
  listeners.add(listener);
  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}
