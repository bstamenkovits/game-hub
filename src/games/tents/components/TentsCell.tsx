import type { Dispatch } from 'react';
import {
  getColIdx,
  getRowIdx,
  type Cell,
  type Mark,
  type Size,
} from '../logic/board';
import type { TentsAction } from '../logic/game';
import { TentIcon, TreeIcon } from './icons';

export interface TentsCellProps {
  readonly cellIdx: number;
  readonly size: Size;
  readonly hasTree: boolean;
  /** Player mark. null when empty and on a tree. */
  readonly value: Cell;
  /** Breaks a rule on the current board. */
  readonly isRuleBreak: boolean;
  /** A cell that the shown hint points to. */
  readonly isHintTarget: boolean;
  /** The mark that the hint gives this empty cell. null for no preview. */
  readonly hintPreviewMark: Mark | null;
  /** A cell that the hint text refers to. */
  readonly isHintReason: boolean;
  readonly isLocked: boolean;
  readonly dispatch: Dispatch<TentsAction>;
}

function createCellLabel(props: TentsCellProps): string {
  const parts = [
    `Row ${String(getRowIdx(props.cellIdx, props.size) + 1)}`,
    `column ${String(getColIdx(props.cellIdx, props.size) + 1)}`,
    props.hasTree ? 'tree' : (props.value ?? 'empty'),
  ];
  if (props.isRuleBreak) {
    parts.push('rule break');
  }
  if (props.isHintTarget) {
    parts.push(
      props.hintPreviewMark === null
        ? 'hint'
        : `hint: ${props.hintPreviewMark}`,
    );
  }
  if (props.isHintReason) {
    parts.push('hint reason');
  }
  return parts.join(', ');
}

function createCellClassName(props: TentsCellProps): string {
  const classNames = ['tents-cell'];
  if (
    props.hasTree ||
    props.value !== null ||
    props.hintPreviewMark === 'grass'
  ) {
    classNames.push('tents-cell--grass');
  }
  if (props.isHintReason) {
    classNames.push('tents-cell--hint-reason');
  }
  if (props.isRuleBreak) {
    classNames.push('tents-cell--rule-break');
  }
  if (props.isHintTarget) {
    classNames.push('tents-cell--hint-target');
  }
  if (props.hintPreviewMark === 'tent') {
    classNames.push('tents-cell--tent-preview');
  }
  return classNames.join(' ');
}

/** One cell. A tap cycles empty → grass → tent → empty. Trees cannot change. */
export function TentsCell(props: TentsCellProps) {
  const { cellIdx, hasTree, value, hintPreviewMark, isLocked, dispatch } =
    props;
  return (
    <button
      type="button"
      className={createCellClassName(props)}
      aria-label={createCellLabel(props)}
      disabled={isLocked}
      onClick={() => {
        dispatch({ type: 'tapCell', cellIdx });
      }}
    >
      {hasTree && <TreeIcon />}
      {(value === 'tent' || hintPreviewMark === 'tent') && <TentIcon />}
    </button>
  );
}
