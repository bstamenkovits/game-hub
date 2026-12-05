import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { GameEntry } from '../games/types';
import type { Theme } from '../theme/theme';
import { HomePage } from './HomePage';

const sampleGames: readonly GameEntry[] = [
  { id: 'alpha', title: 'Alpha', iconUrl: '/icons/alpha.svg' },
  { id: 'beta', title: 'Beta', iconUrl: '/icons/beta.svg' },
];

function renderHomePage(
  games: readonly GameEntry[],
  theme: Theme = 'dark',
  onToggleTheme: () => void = vi.fn(),
) {
  return render(
    <MemoryRouter>
      <HomePage games={games} theme={theme} onToggleTheme={onToggleTheme} />
    </MemoryRouter>,
  );
}

describe('HomePage', () => {
  it('shows an empty message when there are no games', () => {
    renderHomePage([]);

    expect(screen.getByText('No games yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows one link per game, in registry order', () => {
    renderHomePage(sampleGames);

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Alpha', 'Beta']);
  });

  it('links each game to its route', () => {
    renderHomePage(sampleGames);

    expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute(
      'href',
      '/games/alpha',
    );
  });

  it('shows the icon for each game', () => {
    const { container } = renderHomePage(sampleGames);

    const icons = container.querySelectorAll('img.game-icon');
    expect(Array.from(icons, (icon) => icon.getAttribute('src'))).toEqual([
      '/icons/alpha.svg',
      '/icons/beta.svg',
    ]);
  });

  it('shows the light mode toggle as not pressed in the dark theme', () => {
    renderHomePage(sampleGames, 'dark');

    expect(screen.getByRole('button', { name: 'Light mode' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('shows the light mode toggle as pressed in the light theme', () => {
    renderHomePage(sampleGames, 'light');

    expect(screen.getByRole('button', { name: 'Light mode' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('calls onToggleTheme on a tap of the light mode toggle', async () => {
    const user = userEvent.setup();
    const handleToggleTheme = vi.fn();
    renderHomePage(sampleGames, 'dark', handleToggleTheme);

    await user.click(screen.getByRole('button', { name: 'Light mode' }));

    expect(handleToggleTheme).toHaveBeenCalledTimes(1);
  });
});
