import { useCallback, useLayoutEffect, useSyncExternalStore } from 'react';
import { getToggledTheme, THEME_COLORS, type Theme } from './theme';
import { getThemeSnapshot, setTheme, subscribeTheme } from './themeStore';

export interface ThemeControls {
  readonly theme: Theme;
  readonly toggleTheme: () => void;
}

/**
 * The app-wide theme hook. Holds the theme state and its side effects:
 * sets `data-theme` on `<html>` and the `theme-color` meta tag before paint.
 */
export function useTheme(): ThemeControls {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLORS[theme]);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(getToggledTheme(getThemeSnapshot()));
  }, []);

  return { theme, toggleTheme };
}
