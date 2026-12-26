import { Route, Routes } from 'react-router';
import { AquariumScreen } from './games/aquarium/AquariumScreen';
import { StarBattleScreen } from './games/star-battle/StarBattleScreen';
import { SudokuScreen } from './games/sudoku/SudokuScreen';
import { TakuzuScreen } from './games/takuzu/TakuzuScreen';
import { TentsScreen } from './games/tents/TentsScreen';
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
      <Route path="/games/sudoku" element={<SudokuScreen />} />
      <Route path="/games/takuzu" element={<TakuzuScreen />} />
      <Route path="/games/star-battle" element={<StarBattleScreen />} />
      <Route path="/games/tents" element={<TentsScreen />} />
      <Route path="/games/aquarium" element={<AquariumScreen />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
