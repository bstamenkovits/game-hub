import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { THEME_KEY } from './theme/themeStore';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App games={[]} />
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('shows the home page at /', () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', { name: 'Game Hub' }),
    ).toBeInTheDocument();
  });

  it('shows the Sudoku level picker at /games/sudoku', () => {
    window.localStorage.clear();
    renderAt('/games/sudoku');

    expect(screen.getByRole('heading', { name: 'Sudoku' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
  });

  it('shows the Takuzu picker at /games/takuzu', () => {
    window.localStorage.clear();
    renderAt('/games/takuzu');

    expect(screen.getByRole('heading', { name: 'Takuzu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('shows the Star Battle picker at /games/star-battle', () => {
    window.localStorage.clear();
    renderAt('/games/star-battle');

    expect(
      screen.getByRole('heading', { name: 'Star Battle' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('shows the Tents and Trees picker at /games/tents', () => {
    window.localStorage.clear();
    renderAt('/games/tents');

    expect(
      screen.getByRole('heading', { name: 'Tents and Trees' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('shows the Aquarium picker at /games/aquarium', () => {
    window.localStorage.clear();
    renderAt('/games/aquarium');

    expect(
      screen.getByRole('heading', { name: 'Aquarium' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('shows the not-found page for an unknown path', () => {
    renderAt('/does-not-exist');

    expect(
      screen.getByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument();
  });

  it('goes back to the home page from the not-found page', async () => {
    const user = userEvent.setup();
    renderAt('/does-not-exist');

    await user.click(screen.getByRole('link', { name: 'Back to games' }));

    expect(
      screen.getByRole('heading', { name: 'Game Hub' }),
    ).toBeInTheDocument();
  });
});

describe('App theme', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('uses the dark theme when no theme is saved', () => {
    renderAt('/');

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('uses the saved theme', () => {
    window.localStorage.setItem(THEME_KEY, 'light');
    renderAt('/');

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('switches the theme, saves it and keeps it on the Sudoku screen', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await user.click(screen.getByRole('button', { name: 'Light mode' }));

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem(THEME_KEY)).toBe('light');
    expect(screen.getByRole('button', { name: 'Light mode' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Light mode' }));

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem(THEME_KEY)).toBe('dark');
  });

  it('sets the theme-color meta tag to the theme color', async () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#111111';
    document.head.append(meta);
    const user = userEvent.setup();
    renderAt('/');

    await user.click(screen.getByRole('button', { name: 'Light mode' }));

    expect(meta.content).toBe('#ffffff');
    meta.remove();
  });
});
