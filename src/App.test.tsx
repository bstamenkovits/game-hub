import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from './App';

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
