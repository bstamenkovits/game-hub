import { getColIdx, getRowIdx, type Cell, type Size } from '../logic/board';
import { MarkIcon } from './icons';

export interface StarBattleCellProps {
  readonly cellIdx: number;
  readonly size: Size;
  readonly value: Cell;
  readonly regionIdx: number;
  readonly colorIdx: number;
  /** The next cell in the row is in another region. */
  readonly hasRightEdge: boolean;
  /** The cell below is in another region. */
  readonly hasBottomEdge: boolean;
  /** A star that breaks a rule on the current board. */
  readonly isRuleBreak: boolean;
  /** A cell the shown hint points to. */
  readonly isHintTarget: boolean;
  /** What the hint puts in this empty cell, shown faded. null for no preview. */
  readonly hintPreview: Cell;
  /** A cell that proves the hint. */
  readonly isHintReason: boolean;
  readonly isLocked: boolean;
  /** `clickCount` is 0 for a click by keyboard. */
  readonly onCellClick: (cellIdx: number, clickCount: number) => void;
}

function createCellLabel(props: StarBattleCellProps): string {
  const parts = [
    `Row ${String(getRowIdx(props.cellIdx, props.size) + 1)}`,
    `column ${String(getColIdx(props.cellIdx, props.size) + 1)}`,
    `region ${String(props.regionIdx + 1)}`,
    props.value ?? 'empty',
  ];
  if (props.isRuleBreak) {
    parts.push('rule break');
  }
  if (props.isHintTarget) {
    parts.push(
      props.hintPreview === null ? 'hint' : `hint: ${props.hintPreview}`,
    );
  }
  if (props.isHintReason) {
    parts.push('hint reason');
  }
  return parts.join(', ');
}

function createCellClassName(props: StarBattleCellProps): string {
  const classNames = [
    'star-battle-cell',
    `star-battle-cell--color-${String(props.colorIdx)}`,
  ];
  if (props.hasRightEdge) {
    classNames.push('star-battle-cell--edge-right');
  }
  if (props.hasBottomEdge) {
    classNames.push('star-battle-cell--edge-bottom');
  }
  if (props.isRuleBreak) {
    classNames.push('star-battle-cell--rule-break');
  }
  if (props.isHintReason) {
    classNames.push('star-battle-cell--hint-reason');
  }
  if (props.isHintTarget) {
    classNames.push('star-battle-cell--hint-target');
  }
  return classNames.join(' ');
}

/** One cell. A star is a filled circle, a mark is a small ×. An empty cell can show a faded hint preview. */
export function StarBattleCell(props: StarBattleCellProps) {
  const { cellIdx, value, hintPreview, isLocked, onCellClick } = props;
  const symbol = value ?? hintPreview;
  const previewClassName =
    value === null && hintPreview !== null
      ? ' star-battle-symbol--preview'
      : '';
  return (
    <button
      type="button"
      className={createCellClassName(props)}
      aria-label={createCellLabel(props)}
      disabled={isLocked}
      onClick={(event) => {
        onCellClick(cellIdx, event.detail);
      }}
    >
      {symbol !== null && (
        <span
          className={`star-battle-symbol star-battle-symbol--${symbol}${previewClassName}`}
          aria-hidden="true"
        >
          {symbol === 'mark' && <MarkIcon />}
        </span>
      )}
    </button>
  );
}
