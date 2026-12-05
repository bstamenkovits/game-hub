import { Link } from 'react-router';
import type { GameEntry } from '../games/types';
import type { Theme } from '../theme/theme';
import { MoonIcon, SunIcon } from './icons';

export interface HomePageProps {
  readonly games: readonly GameEntry[];
  readonly theme: Theme;
  readonly onToggleTheme: () => void;
}

export function HomePage({ games, theme, onToggleTheme }: HomePageProps) {
  const isLightTheme = theme === 'light';
  return (
    <main className="home">
      <header className="home-header">
        <h1>Game Hub</h1>
        <button
          type="button"
          className="theme-toggle"
          aria-label="Light mode"
          aria-pressed={isLightTheme}
          onClick={onToggleTheme}
        >
          {isLightTheme ? <MoonIcon /> : <SunIcon />}
        </button>
      </header>
      {games.length === 0 ? (
        <p>No games yet.</p>
      ) : (
        <ul className="game-list">
          {games.map((game) => (
            <li key={game.id}>
              <Link to={`/games/${game.id}`} className="game-link">
                <img src={game.iconUrl} alt="" className="game-icon" />
                <span>{game.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
