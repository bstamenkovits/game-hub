import { Link } from 'react-router';
import type { Level } from '../logic/generate';

const LEVEL_OPTIONS: readonly { level: Level; label: string }[] = [
  { level: 'easy', label: 'Easy' },
  { level: 'medium', label: 'Medium' },
  { level: 'hard', label: 'Hard' },
];

export interface LevelPickerProps {
  readonly onPickLevel: (level: Level) => void;
}

export function LevelPicker({ onPickLevel }: LevelPickerProps) {
  return (
    <div className="sudoku-picker">
      <h1 className="sudoku-title">Sudoku</h1>
      <div className="sudoku-levels" role="group" aria-label="Level">
        {LEVEL_OPTIONS.map(({ level, label }) => (
          <button
            key={level}
            type="button"
            className="sudoku-level-button"
            onClick={() => {
              onPickLevel(level);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Link to="/" className="sudoku-link">
        Back to games
      </Link>
    </div>
  );
}
