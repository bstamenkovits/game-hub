import { Route, Routes } from 'react-router';
import { SudokuScreen } from './games/sudoku/SudokuScreen';
import type { GameEntry } from './games/types';
import { HomePage } from './home/HomePage';
import { NotFoundPage } from './home/NotFoundPage';
import { useTheme } from './theme/useTheme';

export interface AppProps {
  readonly games: readonly GameEntry[];
}

export function App({ games }: AppProps) {
  const { theme, toggleTheme } = useTheme();
  return (
    <Routes>
      <Route
        path="/"
        element={
          <HomePage games={games} theme={theme} onToggleTheme={toggleTheme} />
        }
      />
      <Route path="/games/sudoku" element={<SudokuScreen theme={theme} />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
