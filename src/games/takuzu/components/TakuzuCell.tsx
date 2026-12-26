import type { Dispatch } from 'react';
import {
  getColIdx,
  getRowIdx,
  type Cell,
  type Size,
  type Tile,
} from '../logic/board';
import type { TakuzuAction } from '../logic/game';

export interface TakuzuCellProps {
  readonly cellIdx: number;
  readonly size: Size;
  /** Given or player value. null when empty. */
  readonly value: Cell;
  readonly isGiven: boolean;
  /** Breaks a rule on the current board. */
  readonly isRuleBreak: boolean;
  /** The cell the shown hint points to. */
  readonly isHintTarget: boolean;
  /** The tile the hint places in this empty cell, shown faded. null for no preview. */
  readonly hintPreviewTile: Tile | null;
  /** A cell the hint text refers to. */
  readonly isHintReason: boolean;
  readonly isLocked: boolean;
  readonly dispatch: Dispatch<TakuzuAction>;
}

/** Spoken names match the symbols: 'blue' is a ring, 'green' is a dot. */
const TILE_LABELS = { blue: 'ring', green: 'dot' } as const;

function createCellLabel(props: TakuzuCellProps): string {
  const parts = [
    `Row ${String(getRowIdx(props.cellIdx, props.size) + 1)}`,
    `column ${String(getColIdx(props.cellIdx, props.size) + 1)}`,
    props.value === null ? 'empty' : TILE_LABELS[props.value],
  ];
  if (props.isGiven) {
    parts.push('given');
  }
  if (props.isRuleBreak) {
    parts.push('rule break');
  }
  if (props.isHintTarget) {
    parts.push(
      props.hintPreviewTile === null
        ? 'hint'
        : `hint: ${TILE_LABELS[props.hintPreviewTile]}`,
    );
  }
  if (props.isHintReason) {
    parts.push('hint reason');
  }
  return parts.join(', ');
}

function createCellClassName(props: TakuzuCellProps): string {
  const classNames = ['takuzu-cell'];
  if (props.isGiven) {
    classNames.push('takuzu-cell--given');
  }
  if (props.isRuleBreak) {
    classNames.push('takuzu-cell--rule-break');
  }
  if (props.isHintReason) {
    classNames.push('takuzu-cell--hint-reason');
  }
  if (props.isHintTarget) {
    classNames.push('takuzu-cell--hint-target');
  }
  return classNames.join(' ');
}

/** 'blue' shows as a ring, 'green' as a dot. An empty cell can show a faded hint preview. */
function createTileClassName(props: TakuzuCellProps): string {
  if (props.value === null && props.hintPreviewTile !== null) {
    return `takuzu-tile takuzu-tile--${props.hintPreviewTile} takuzu-tile--preview`;
  }
  return `takuzu-tile takuzu-tile--${props.value ?? 'empty'}`;
}

/** One cell. A tap cycles empty → blue → green → empty. Givens cannot change. */
export function TakuzuCell(props: TakuzuCellProps) {
  const { cellIdx, isLocked, dispatch } = props;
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
      <span className={createTileClassName(props)} aria-hidden="true" />
    </button>
  );
}
