import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { GameEntry } from '../games/types';
import { HomePage } from './HomePage';

const sampleGames: readonly GameEntry[] = [
  { id: 'alpha', title: 'Alpha', iconUrl: '/icons/alpha.svg' },
  { id: 'beta', title: 'Beta', iconUrl: '/icons/beta.svg' },
];

function renderHomePage(games: readonly GameEntry[]) {
  return render(
    <MemoryRouter>
      <HomePage games={games} />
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
});
