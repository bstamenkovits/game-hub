import type { Dispatch } from 'react';
import { Link } from 'react-router';
import {
  SIZES,
  STAR_COUNTS,
  isStarCountAllowed,
  type Size,
  type StarCount,
} from '../logic/board';
import type { StarBattleAction } from '../logic/game';
import { LEVELS, type Level, type PuzzleRequest } from '../logic/levels';

export const LEVEL_LABELS: Readonly<Record<Level, string>> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export function getSizeLabel(size: Size): string {
  return `${String(size)}x${String(size)}`;
}

export function getStarCountLabel(starCount: StarCount): string {
  return starCount === 1 ? '1 star' : `${String(starCount)} stars`;
}

export interface StarBattlePickerProps {
  readonly request: PuzzleRequest;
  readonly dispatch: Dispatch<StarBattleAction>;
  readonly onStart: () => void;
}

/** Size, star count and level choice before a game. */
export function StarBattlePicker({
  request,
  dispatch,
  onStart,
}: StarBattlePickerProps) {
  const { size, starCount, level } = request;
  return (
    <div className="star-battle-picker">
      <h1 className="star-battle-title">Star Battle</h1>
      <div className="star-battle-option-group" role="group" aria-label="Size">
        {SIZES.map((sizeOption) => (
          <button
            key={sizeOption}
            type="button"
            className="star-battle-option-button"
            aria-pressed={sizeOption === size}
            onClick={() => {
              dispatch({ type: 'pickSize', size: sizeOption });
            }}
          >
            {getSizeLabel(sizeOption)}
          </button>
        ))}
      </div>
      <div
        className="star-battle-option-group"
        role="group"
        aria-label="Star count"
      >
        {STAR_COUNTS.map((starCountOption) => (
          <button
            key={starCountOption}
            type="button"
            className="star-battle-option-button"
            aria-pressed={starCountOption === starCount}
            disabled={!isStarCountAllowed(size, starCountOption)}
            onClick={() => {
              dispatch({ type: 'pickStarCount', starCount: starCountOption });
            }}
          >
            {getStarCountLabel(starCountOption)}
          </button>
        ))}
      </div>
      <div className="star-battle-option-group" role="group" aria-label="Level">
        {LEVELS.map((levelOption) => (
          <button
            key={levelOption}
            type="button"
            className="star-battle-option-button"
            aria-pressed={levelOption === level}
            onClick={() => {
              dispatch({ type: 'pickLevel', level: levelOption });
            }}
          >
            {LEVEL_LABELS[levelOption]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="star-battle-start-button"
        onClick={onStart}
      >
        Start
      </button>
      <Link to="/" className="star-battle-link">
        Back to games
      </Link>
    </div>
  );
}
