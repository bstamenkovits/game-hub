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

export interface TakuzuPickerProps {
  readonly size: Size;
  readonly level: Level;
  readonly onPickSize: (size: Size) => void;
  readonly onPickLevel: (level: Level) => void;
  readonly onStart: () => void;
}

/** Size and level choice before a game. */
export function TakuzuPicker({
  size,
  level,
  onPickSize,
  onPickLevel,
  onStart,
}: TakuzuPickerProps) {
  return (
    <div className="takuzu-picker">
      <h1 className="takuzu-title">Takuzu</h1>
      <div className="takuzu-option-group" role="group" aria-label="Size">
        {SIZES.map((sizeOption) => (
          <button
            key={sizeOption}
            type="button"
            className="takuzu-option-button"
            aria-pressed={sizeOption === size}
            onClick={() => {
              onPickSize(sizeOption);
            }}
          >
            {getSizeLabel(sizeOption)}
          </button>
        ))}
      </div>
      <div className="takuzu-option-group" role="group" aria-label="Level">
        {LEVELS.map((levelOption) => (
          <button
            key={levelOption}
            type="button"
            className="takuzu-option-button"
            aria-pressed={levelOption === level}
            onClick={() => {
              onPickLevel(levelOption);
            }}
          >
            {LEVEL_LABELS[levelOption]}
          </button>
        ))}
      </div>
      <button type="button" className="takuzu-start-button" onClick={onStart}>
        Start
      </button>
      <Link to="/" className="takuzu-link">
        Back to games
      </Link>
    </div>
  );
}
