import { Link } from 'react-router';
import type { GameEntry } from '../games/types';

export interface HomePageProps {
  readonly games: readonly GameEntry[];
}

export function HomePage({ games }: HomePageProps) {
  return (
    <main className="home">
      <h1>Game Hub</h1>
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
