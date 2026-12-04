import type { Dispatch } from 'react';
import type { Cell, Digit } from '../logic/board';
import { getColIdx, getRowIdx } from '../logic/board';
import type { SudokuAction } from '../logic/game';

const DRAFT_POSITIONS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export interface SudokuCellProps {
  readonly cellIdx: number;
  /** Given or user value. 0 when empty. */
  readonly value: Cell;
  readonly isGiven: boolean;
  readonly drafts: readonly Digit[];
  readonly isSelected: boolean;
  /** In the row, column or box of the selected cell. */
  readonly isPeer: boolean;
  /** Has the same placed value as the selected cell. */
  readonly isSameValue: boolean;
  readonly isConflict: boolean;
  readonly isWrong: boolean;
  readonly dispatch: Dispatch<SudokuAction>;
}

function createCellLabel(props: SudokuCellProps): string {
  const parts = [
    `Row ${String(getRowIdx(props.cellIdx) + 1)}`,
    `column ${String(getColIdx(props.cellIdx) + 1)}`,
    props.value === 0 ? 'empty' : String(props.value),
  ];
  if (props.isGiven) {
    parts.push('given');
  }
  if (props.value === 0 && props.drafts.length > 0) {
    parts.push(`drafts ${props.drafts.join(' ')}`);
  }
  if (props.isConflict) {
    parts.push('conflict');
  }
  if (props.isWrong) {
    parts.push('wrong');
  }
  return parts.join(', ');
}

function createCellClassName(props: SudokuCellProps): string {
  const rowIdx = getRowIdx(props.cellIdx);
  const colIdx = getColIdx(props.cellIdx);
  const classNames = ['sudoku-cell'];
  if (colIdx % 3 === 2 && colIdx < 8) {
    classNames.push('sudoku-cell--box-right');
  }
  if (rowIdx % 3 === 2 && rowIdx < 8) {
    classNames.push('sudoku-cell--box-bottom');
  }
  if (props.isGiven) {
    classNames.push('sudoku-cell--given');
  }
  if (props.isPeer) {
    classNames.push('sudoku-cell--peer');
  }
  if (props.isSameValue) {
    classNames.push('sudoku-cell--same-value');
  }
  if (props.isSelected) {
    classNames.push('sudoku-cell--selected');
  }
  if (props.isConflict) {
    classNames.push('sudoku-cell--conflict');
  }
  if (props.isWrong) {
    classNames.push('sudoku-cell--wrong');
  }
  return classNames.join(' ');
}

export function SudokuCell(props: SudokuCellProps) {
  const { cellIdx, value, drafts, isSelected, dispatch } = props;
  return (
    <button
      type="button"
      className={createCellClassName(props)}
      aria-label={createCellLabel(props)}
      aria-pressed={isSelected}
      onClick={() => {
        dispatch({ type: 'select', cellIdx });
      }}
    >
      {value !== 0 ? (
        <span className="sudoku-cell-value">{value}</span>
      ) : (
        <span className="sudoku-drafts" aria-hidden="true">
          {DRAFT_POSITIONS.map((digit) => (
            <span key={digit} className="sudoku-draft">
              {drafts.includes(digit) ? digit : ''}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}
