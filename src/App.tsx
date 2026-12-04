import { Route, Routes } from 'react-router';
import { SudokuScreen } from './games/sudoku/SudokuScreen';
import type { GameEntry } from './games/types';
import { HomePage } from './home/HomePage';
import { NotFoundPage } from './home/NotFoundPage';

export interface AppProps {
  readonly games: readonly GameEntry[];
}

export function App({ games }: AppProps) {
  return (
    <Routes>
      <Route path="/" element={<HomePage games={games} />} />
      <Route path="/games/sudoku" element={<SudokuScreen />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
