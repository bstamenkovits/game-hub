import { Link } from 'react-router';
import { SIZES, type Size } from '../logic/board';
import { LEVELS, type Level } from '../logic/generate';

export const LEVEL_LABELS: Readonly<Record<Level, string>> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export function getSizeLabel(size: Size): string {
  return `${String(size)}x${String(size)}`;
}

export interface AquariumPickerProps {
  readonly size: Size;
  readonly level: Level;
  readonly onPickSize: (size: Size) => void;
  readonly onPickLevel: (level: Level) => void;
  readonly onStart: () => void;
}

/** Size and level choice before a game. */
export function AquariumPicker({
  size,
  level,
  onPickSize,
  onPickLevel,
  onStart,
}: AquariumPickerProps) {
  return (
    <div className="aquarium-picker">
      <h1 className="aquarium-title">Aquarium</h1>
      <div className="aquarium-option-group" role="group" aria-label="Size">
        {SIZES.map((sizeOption) => (
          <button
            key={sizeOption}
            type="button"
            className="aquarium-option-button"
            aria-pressed={sizeOption === size}
            onClick={() => {
              onPickSize(sizeOption);
            }}
          >
            {getSizeLabel(sizeOption)}
          </button>
        ))}
      </div>
      <div className="aquarium-option-group" role="group" aria-label="Level">
        {LEVELS.map((levelOption) => (
          <button
            key={levelOption}
            type="button"
            className="aquarium-option-button"
            aria-pressed={levelOption === level}
            onClick={() => {
              onPickLevel(levelOption);
            }}
          >
            {LEVEL_LABELS[levelOption]}
          </button>
        ))}
      </div>
      <button type="button" className="aquarium-start-button" onClick={onStart}>
        Start
      </button>
      <Link to="/" className="aquarium-link">
        Back to games
      </Link>
    </div>
  );
}
