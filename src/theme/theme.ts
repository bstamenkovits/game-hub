/** Pure theme logic. No React, no DOM, no storage. */

export type Theme = 'dark' | 'light';

/** The theme when no valid choice is saved. */
export const DEFAULT_THEME: Theme = 'dark';

/** Browser UI color (`<meta name="theme-color">`) for each theme. */
export const THEME_COLORS: Readonly<Record<Theme, string>> = {
  dark: '#111111',
  light: '#ffffff',
};

/** Returns true when `value` is a valid theme name. */
export function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light';
}

/** Returns the saved theme, or DEFAULT_THEME when the saved value is missing or invalid. */
export function parseTheme(value: unknown): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}

/** Returns the other theme. */
export function getToggledTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}
